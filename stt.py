import json, os, sys, time
import numpy as np


def load_env(path=os.path.expanduser("~/.hermes/.env")):
    try:
        for ln in open(path):
            ln = ln.strip()
            if ln and not ln.startswith("#") and "=" in ln:
                k, v = ln.split("=", 1)
                os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))
    except Exception:
        pass


load_env()
ENGINE = os.environ.get("LEX_STT_ENGINE", "groq").lower()
GROQ_MODEL = os.environ.get("LEX_STT_MODEL", "whisper-large-v3-turbo")
LOCAL_MODEL = os.environ.get("LEX_WHISPER", "base.en")
PROMPT = os.environ.get("LEX_STT_PROMPT", "Lex, open the browser. Hey Lex, go to the file manager.")
LANG = os.environ.get("LEX_STT_LANG", "en")

client = None
if ENGINE == "groq" and os.environ.get("GROQ_API_KEY"):
    try:
        from groq import Groq
        client = Groq(api_key=os.environ["GROQ_API_KEY"])
    except Exception as e:
        sys.stderr.write("groq init failed: %s\n" % e)

local = None


def get_local():
    global local
    if local is None:
        from faster_whisper import WhisperModel
        local = WhisperModel(LOCAL_MODEL, compute_type="int8", cpu_threads=os.cpu_count() or 4)
        local.transcribe(np.zeros(16000, dtype=np.float32), language=LANG, beam_size=1)
    return local


def run_local(p):
    segs, _ = get_local().transcribe(
        p, language=LANG, beam_size=5, best_of=1, temperature=0.0,
        initial_prompt=PROMPT, hotwords="Lex", without_timestamps=True,
        condition_on_previous_text=False, vad_filter=True,
        vad_parameters={"min_silence_duration_ms": 500, "speech_pad_ms": 300},
    )
    return " ".join(s.text.strip() for s in segs if s.no_speech_prob < 0.6)


def run_groq(p):
    with open(p, "rb") as f:
        r = client.audio.transcriptions.create(
            file=(os.path.basename(p), f.read()), model=GROQ_MODEL,
            language=LANG, prompt=PROMPT, temperature=0.0, response_format="json")
    return (r.text or "").strip()


if client is None:
    get_local()
print(json.dumps({"ready": True}), flush=True)

for line in sys.stdin:
    p = line.strip()
    if not p:
        continue
    t0 = time.time()
    txt, used = None, "local"
    if client is not None:
        try:
            txt, used = run_groq(p), "groq"
        except Exception as e:
            sys.stderr.write("groq failed, falling back: %s\n" % e)
    try:
        if txt is None:
            txt = run_local(p)
        sys.stderr.write("stt[%s] %.2fs: %s\n" % (used, time.time() - t0, txt))
        sys.stderr.flush()
        print(json.dumps({"text": txt}), flush=True)
    except Exception as e:
        print(json.dumps({"error": str(e)}), flush=True)
