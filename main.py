
from pathlib import Path
from contextlib import asynccontextmanager
import pickle
import re

import numpy as np
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from tensorflow.keras.models import load_model
from tensorflow.keras.preprocessing.sequence import pad_sequences


# --------------------------------------------------
# 1. PROJECT PATHS AND CONSTANTS
# --------------------------------------------------

BASE_DIR = Path(__file__).resolve().parent
STATIC_DIR = BASE_DIR / "static"
ARTIFACTS_DIR = BASE_DIR / "Artifacts"

model_path = ARTIFACTS_DIR / "BiGRU_Modle.keras"
tokenizer_path = ARTIFACTS_DIR / "tokenizer.pkl"

max_sequence_length = 50

emotion_labels = [
    "sadness",
    "joy",
    "love",
    "anger",
    "fear",
    "surprise"
]

EMOTION_EMOJIS = {
    "sadness": "😢",
    "joy": "😄",
    "love": "❤️",
    "anger": "😠",
    "fear": "😨",
    "surprise": "😲"
}


# --------------------------------------------------
# 2. TEXT PREPROCESSING
# --------------------------------------------------

def preprocess_text(text: str) -> str:
    text = text.lower()
    text = re.sub(r"'", "", text)
    text = re.sub(r"[^a-z0-9\s]", " ", text)
    text = re.sub(r"\s+", " ", text).strip()
    return text


# --------------------------------------------------
# 3. REQUEST AND RESPONSE SCHEMAS
# --------------------------------------------------

class TextInput(BaseModel):
    text: str = Field(
        ...,
        min_length=1,
        max_length=2000,
        description="The sentence to analyze",
        json_schema_extra={
            "example": "I feel so happy and excited"
        }
    )


class PredictionResponse(BaseModel):
    text: str
    predicted_emotion: str
    confidence: float
    all_probabilites: dict[str, float]


class HealthResponse(BaseModel):
    model_config = {"protected_namespaces": ()}

    status: str
    model_loaded: bool


# --------------------------------------------------
# 4. MODEL LOADING AND LIFESPAN
# --------------------------------------------------

dl_model = {}


@asynccontextmanager
async def lifespan(app: FastAPI):

    print("Loading the model and tokenizer...")

    try:
        if not model_path.is_file():
            raise FileNotFoundError(
                f"BiGRU model not found: {model_path}"
            )

        if not tokenizer_path.is_file():
            raise FileNotFoundError(
                f"Tokenizer not found: {tokenizer_path}"
            )

        print("Loading BiGRU Model...")

        dl_model["BiGRU"] = load_model(
            str(model_path),
            compile=False
        )

        print("Loading Tokenizer...")

        with open(tokenizer_path, "rb") as file:
            dl_model["Tokenizer"] = pickle.load(file)

        print("Model and tokenizer loaded successfully!")

    except Exception as e:
        dl_model.clear()
        print(f"MODEL LOADING ERROR: {type(e).__name__}: {e}")
        raise

    yield

    dl_model.clear()
    print("Model resources cleared.")


# --------------------------------------------------
# 5. FASTAPI APPLICATION AND STATIC FILES
# --------------------------------------------------

app = FastAPI(
    title="EmotiSense AI",
    description="Emotion Prediction using BiGRU Deep Learning Model",
    version="1.0.0",
    lifespan=lifespan
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.mount(
    "/static",
    StaticFiles(directory=str(STATIC_DIR)),
    name="static"
)


# --------------------------------------------------
# 6. API ENDPOINTS
# --------------------------------------------------

# A. Homepage
@app.get("/", include_in_schema=False)
def server_ui():

    index_path = STATIC_DIR / "index.html"

    if not index_path.is_file():
        raise HTTPException(
            status_code=404,
            detail="Frontend index.html not found."
        )

    return FileResponse(str(index_path))


# B. Health Check
@app.get("/health", response_model=HealthResponse)
def health_check():

    model_loaded = (
        dl_model.get("BiGRU") is not None
        and dl_model.get("Tokenizer") is not None
    )

    return HealthResponse(
        status="Server is running",
        model_loaded=model_loaded
    )


# C. Emotion Prediction
@app.post("/predict", response_model=PredictionResponse)
def predict_emotion(text_input: TextInput):

    BiGRU_model = dl_model.get("BiGRU")
    tokenizer_model = dl_model.get("Tokenizer")

    if BiGRU_model is None or tokenizer_model is None:
        raise HTTPException(
            status_code=503,
            detail="Model is not loaded yet. Please try again later."
        )

    try:
        # 1. Preprocess input
        cleaned_text = preprocess_text(text_input.text)

        if not cleaned_text:
            raise HTTPException(
                status_code=422,
                detail="Please enter meaningful text."
            )

        # 2. Tokenization
        tokenized_text = tokenizer_model.texts_to_sequences(
            [cleaned_text]
        )

        # 3. Padding
        padded_sequence = pad_sequences(
            tokenized_text,
            maxlen=max_sequence_length,
            padding="post",
            truncating="post"
        )

        # 4. Prediction
        probabilities = BiGRU_model.predict(
            padded_sequence,
            verbose=0
        )[0]

        # 5. Get predicted emotion
        top_emotion_index = int(np.argmax(probabilities))

        all_probabilites = {
            label: float(prob)
            for prob, label in zip(
                probabilities,
                emotion_labels
            )
        }

        return PredictionResponse(
            text=text_input.text,
            predicted_emotion=emotion_labels[top_emotion_index],
            confidence=float(probabilities[top_emotion_index]),
            all_probabilites=all_probabilites
        )

    except HTTPException:
        raise

    except Exception as e:
        print(f"PREDICTION ERROR: {type(e).__name__}: {e}")

        raise HTTPException(
            status_code=500,
            detail="An error occurred during emotion prediction."
        )
