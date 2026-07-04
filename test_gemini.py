from google import genai
import os
from dotenv import load_dotenv

load_dotenv()

api_key = os.getenv("GOOGLE_API_KEY")
print(f"Testing with key ending: ...{api_key[-6:]}")

client = genai.Client(api_key=api_key)

try:
    response = client.models.generate_content(
        model="gemini-2.5-flash",
        contents="Say hello"
    )
    print("✅ SUCCESS:")
    print(response.text)
except Exception as e:
    print(f"❌ ERROR: {e}")
