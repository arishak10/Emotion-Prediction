# EmotiSense – Text Emotion Prediction

EmotiSense is a Natural Language Processing (NLP) project that identifies human emotions from text using a Bidirectional Gated Recurrent Unit (BiGRU) deep learning model.

The application analyzes user-input text and predicts the most likely emotion along with its confidence score and probability distribution across six emotion categories.

## Live Demo

[Try EmotiSense AI](https://emotion-prediction-973y.onrender.com)

## Project Overview

EmotiSense is designed to explore how deep learning and Natural Language Processing can be used to understand emotional expressions in written text.

The system processes the input sentence, converts it into numerical sequences using a trained tokenizer, and passes it to a BiGRU model for emotion classification.

## Emotion Categories

The model predicts six different emotions:

- Sadness 😢
- Joy 😄
- Love ❤️
- Anger 😠
- Fear 😨
- Surprise 😲

## Key Features

- Text-based emotion detection
- Deep learning-based emotion classification
- BiGRU neural network architecture
- Text preprocessing and tokenization
- Prediction confidence score
- Probability distribution for all six emotions
- FastAPI-based backend
- Interactive web interface
- REST API integration
- Model health-check endpoint

## Tech Stack

| Category | Technologies |
|---|---|
| Programming Language | Python |
| Machine Learning | TensorFlow, Keras |
| Deep Learning | BiGRU |
| NLP | Text Preprocessing, Tokenization |
| Backend | FastAPI |
| Data Processing | NumPy |
| Model Storage | Pickle, Keras |
| Frontend | HTML, CSS, JavaScript |
| Deployment | Render |
| Version Control | Git, GitHub |

## Project Structure

```text
Emotion-Prediction/
│
├── Artifacts/
│   ├── BiGRU_Modle.keras
│   └── tokenizer.pkl
│
├── static/
│   ├── index.html
│   ├── style.css
│   └── script.js
│
├── Emotion_Prediction.ipynb
├── main.py
├── requirements.txt
├── runtime.txt
├── .python-version
├── .gitignore
└── README.md
```

## How It Works

1. **Text Input:** The user enters a sentence into the application.
2. **Text Preprocessing:** The input text is cleaned and normalized.
3. **Tokenization:** The trained tokenizer converts text into numerical sequences.
4. **Sequence Padding:** The input sequence is padded to a fixed length of 50.
5. **Emotion Classification:** The BiGRU model analyzes the sequence and generates prediction probabilities.
6. **Result Generation:** The application displays the predicted emotion, confidence score, and probability distribution.

## Installation and Setup

### 1. Clone the Repository

```bash
git clone https://github.com/arishak10/Emotion-Prediction.git
```

### 2. Navigate to the Project Directory

```bash
cd Emotion-Prediction
```

### 3. Create a Virtual Environment

```bash
python -m venv venv
```

### 4. Activate the Virtual Environment

**Windows:**

```bash
venv\Scripts\activate
```

### 5. Install Dependencies

```bash
pip install -r requirements.txt
```

### 6. Run the Application

```bash
uvicorn main:app --reload
```

### 7. Open in Browser

```text
http://127.0.0.1:8000
```

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | `/` | Application homepage |
| GET | `/health` | Checks server and model status |
| POST | `/predict` | Predicts emotion from input text |
| GET | `/docs` | Interactive API documentation |

### Prediction API Example

**Request:**

```json
{
  "text": "I feel so happy and excited today"
}
```

**Response:**

```json
{
  "text": "I feel so happy and excited today",
  "predicted_emotion": "joy",
  "confidence": 0.95,
  "all_probabilites": {
    "sadness": 0.01,
    "joy": 0.95,
    "love": 0.01,
    "anger": 0.01,
    "fear": 0.01,
    "surprise": 0.01
  }
}
```

*The response values above are illustrative.*

## Model Information

- Architecture: Bidirectional GRU (BiGRU)
- Framework: TensorFlow / Keras
- Maximum Sequence Length: 50
- Output Classes: 6
- Model Format: `.keras`
- Tokenizer Format: `.pkl`

## Future Improvements

- Multilingual emotion detection
- Improved model performance
- Support for longer text inputs
- Emotion analysis for larger text datasets
- Model evaluation and performance visualization

## Author

**Arisha Khan**

Computer Science Student | AI/ML Enthusiast

- GitHub: [@arishak10](https://github.com/arishak10)
- LinkedIn: [Arisha Khan](https://linkedin.com/in/arishakhan10)

---

If you find this project interesting, consider giving the repository a star.

**Built with Python, Deep Learning, and NLP.**

