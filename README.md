# 🥗 NutriBot — AI Nutrition Agent

> Personalised nutrition planning, calorie analysis, BMI calculator, family diet recommendations, and Indian cuisine expertise — powered by **IBM Watsonx.ai Granite** models and **Flask**.

---

## ✨ Features

| Feature | Description |
|---|---|
| 💬 **AI Chat** | Real-time chat with IBM Granite model for nutrition Q&A |
| 🥗 **Meal Planner** | 7-day personalised Indian meal plan based on your profile |
| 📊 **Meal Analyzer** | Calorie & macro breakdown for any meal you describe |
| ⚖️ **BMI Calculator** | Visual BMI gauge with AI-powered personalised tips |
| 👨‍👩‍👧 **Family Profiles** | Add multiple family members and get one combined plan |
| 🌙 **Dark Mode** | Seamless light/dark toggle, persisted in local storage |
| 📱 **Mobile Responsive** | Fully responsive Bootstrap 5 layout |
| 🇮🇳 **Indian Cuisine First** | Default meal suggestions use Indian staples |
| 🤖 **Demo Mode** | Works offline with sample responses when API key is not set |

---

## 🏗️ Project Structure

```
nutrition-agent/
├── app.py                  # Flask backend + Watsonx.ai integration
├── requirements.txt        # Python dependencies
├── .env                    # Your secrets (never commit this!)
├── .env.example            # Template to share safely
├── templates/
│   └── index.html          # Single-page HTML frontend
└── static/
    ├── css/
    │   └── style.css       # Custom CSS — dark mode, animations
    └── js/
        └── app.js          # Frontend JavaScript
```

---

## 🚀 Quick Start (Local)

### 1. Prerequisites
- Python 3.10+
- IBM Cloud account (free tier works)
- IBM Watsonx.ai project

### 2. Clone / Download
```bash
git clone <your-repo-url>
cd nutrition-agent
```

### 3. Create & Activate a Virtual Environment
```bash
# Windows
python -m venv venv
venv\Scripts\activate

# macOS / Linux
python -m venv venv
source venv/bin/activate
```

### 4. Install Dependencies
```bash
pip install -r requirements.txt
```

### 5. Configure IBM Credentials
```bash
cp .env.example .env
```
Open `.env` and fill in your values:

```env
IBM_CLOUD_API_KEY=your_actual_api_key_here
WATSONX_PROJECT_ID=your_project_id_here
WATSONX_URL=https://us-south.ml.cloud.ibm.com
WATSONX_MODEL_ID=ibm/granite-13b-chat-v2
FLASK_SECRET_KEY=some-random-long-string
```

> **Where to find these values:**
> - **IBM_CLOUD_API_KEY** → [cloud.ibm.com](https://cloud.ibm.com) → Manage → Access (IAM) → API Keys → Create
> - **WATSONX_PROJECT_ID** → [watsonx.ai](https://www.ibm.com/watsonx) → Projects → Your Project → Manage → General → Project ID
> - **WATSONX_URL** → `https://us-south.ml.cloud.ibm.com` (US South), or `https://eu-de.ml.cloud.ibm.com` (Frankfurt), etc.

### 6. Run the App
```bash
python app.py
```

Open `http://localhost:5000` in your browser. 🎉

---

## 🤖 Customising Agent Behaviour — `AGENT_INSTRUCTIONS`

The top of `app.py` contains a large `AGENT_INSTRUCTIONS` dictionary. **No prompt engineering needed** — just edit the values:

```python
AGENT_INSTRUCTIONS = {
    # 1. Change the agent's name, tone, and persona
    "persona": "You are NutriBot, a warm and knowledgeable AI nutrition assistant…",

    # 2. Add / remove diet specialisations
    "diet_specializations": [
        "Diabetic-friendly low-GI meal planning",
        "Keto diet",
        ...
    ],

    # 3. Fine-tune Indian food preferences
    "indian_food_preferences": {
        "default_cuisine": "Indian",
        "staple_grains": ["brown rice", "bajra", "ragi"],
        ...
    },

    # 4. Change response length / format
    "response_format": "Keep responses under 300 words…",

    # 5. Add or tighten safety rules
    "safety_rules": [
        "NEVER recommend more than 500 kcal deficit per day",
        ...
    ],

    # 6. Respond in Hinglish instead of English
    "language": "Hinglish",
}
```

All changes take effect on the **next server restart** (no re-deploy needed in development mode).

---

## 🌐 API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET`  | `/` | Serve the web app |
| `POST` | `/api/chat` | Chat with NutriBot |
| `POST` | `/api/meal-plan` | Generate 7-day meal plan |
| `POST` | `/api/nutrition-analysis` | Analyse meal nutritional content |
| `POST` | `/api/bmi` | Calculate BMI + AI advice |
| `POST` | `/api/family-plan` | Family nutrition plan |
| `POST` | `/api/clear-history` | Clear session chat history |
| `GET`  | `/api/status` | Health check |

### Example: Chat API
```bash
curl -X POST http://localhost:5000/api/chat \
  -H "Content-Type: application/json" \
  -d '{"message": "Give me a healthy Indian dinner for a diabetic person"}'
```

### Example: BMI API
```bash
curl -X POST http://localhost:5000/api/bmi \
  -H "Content-Type: application/json" \
  -d '{"weight": 75, "height": 170}'
```

---

## 🐳 Docker Deployment

### 1. Create `Dockerfile`
```dockerfile
FROM python:3.11-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
EXPOSE 5000
CMD ["gunicorn", "--bind", "0.0.0.0:5000", "--workers", "2", "app:app"]
```

### 2. Create `.dockerignore`
```
.env
venv/
__pycache__/
*.pyc
```

### 3. Build & Run
```bash
docker build -t nutribot .
docker run -p 5000:5000 --env-file .env nutribot
```

---

## ☁️ IBM Code Engine Deployment

```bash
# Install IBM Cloud CLI + Code Engine plugin
ibmcloud plugin install code-engine

# Target your resource group & region
ibmcloud target -r us-south -g Default

# Create a Code Engine project
ibmcloud ce project create --name nutrition-agent

# Select the project
ibmcloud ce project select --name nutrition-agent

# Create the app (from local source — builds via Buildpacks)
ibmcloud ce app create \
  --name nutribot \
  --build-source . \
  --strategy buildpacks \
  --port 5000 \
  --env IBM_CLOUD_API_KEY=<your-key> \
  --env WATSONX_PROJECT_ID=<your-project-id> \
  --env WATSONX_URL=https://us-south.ml.cloud.ibm.com \
  --env WATSONX_MODEL_ID=ibm/granite-13b-chat-v2 \
  --env FLASK_SECRET_KEY=<random-string>
```

---

## ☁️ Heroku Deployment

### 1. Create `Procfile`
```
web: gunicorn app:app
```

### 2. Deploy
```bash
heroku create nutribot-app
heroku config:set IBM_CLOUD_API_KEY=your_key
heroku config:set WATSONX_PROJECT_ID=your_project_id
heroku config:set WATSONX_URL=https://us-south.ml.cloud.ibm.com
heroku config:set FLASK_SECRET_KEY=random-string
git push heroku main
```

---

## 🔒 Security Checklist

- [x] API keys stored in `.env` (never hard-coded)
- [x] `.env` added to `.gitignore`
- [x] `.env.example` provided for teammates (no real secrets)
- [x] Flask `SECRET_KEY` is environment-specific
- [ ] Set `FLASK_DEBUG=0` and `FLASK_ENV=production` in production
- [ ] Use HTTPS in production (Gunicorn + Nginx or a PaaS)
- [ ] Rotate your IBM Cloud API key periodically

---

## 🎨 Changing the UI

| What | Where |
|------|-------|
| Colours / fonts | `static/css/style.css` — edit the `:root` CSS variables |
| Dark-mode colours | `[data-theme="dark"]` block in `style.css` |
| Quick prompt buttons | `templates/index.html` — `.quick-btn` elements |
| Daily tips | `static/js/app.js` — `NUTRITION_TIPS` array |
| Agent persona | `app.py` — `AGENT_INSTRUCTIONS["persona"]` |
| Supported models | `.env` — `WATSONX_MODEL_ID` |

---

## 🧪 Running in Demo Mode (No API Key)

If `IBM_CLOUD_API_KEY` is not set or is the placeholder value, the app automatically runs in **Demo Mode**:
- All chat endpoints return pre-written sample responses
- The status badge shows **"Demo Mode"** instead of "Watsonx.ai Online"
- All UI features (BMI gauge, meal planner form, family profiles) remain fully functional

---

## 📦 Dependencies

| Package | Purpose |
|---------|---------|
| `flask` | Web framework |
| `flask-cors` | Cross-Origin Resource Sharing |
| `python-dotenv` | Load `.env` variables |
| `ibm-watsonx-ai` | IBM Watsonx.ai SDK (Granite model inference) |
| `requests` | HTTP client |
| `gunicorn` | Production WSGI server |

---

## 📄 License

MIT — feel free to use, modify, and distribute.

---

## 🙏 Credits

- **IBM Watsonx.ai** — [ibm.com/watsonx](https://www.ibm.com/watsonx)
- **Granite Models** — IBM Research
- **Bootstrap 5** — UI framework
- **Marked.js** — Markdown rendering in the browser
