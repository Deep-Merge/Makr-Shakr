FROM python:3.12-slim

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY app ./app
COPY data/drink_mappings.csv ./data/drink_mappings.csv
COPY data/drink_mappings.live.csv ./data/drink_mappings.live.csv

EXPOSE 8080
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8080"]
