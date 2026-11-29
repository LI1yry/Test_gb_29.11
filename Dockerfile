FROM python:3.13-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY main.py app.py ./
COPY static ./static
RUN useradd --create-home lumi && mkdir /app/data && chown lumi:lumi /app/data
USER lumi
ENV HOST=0.0.0.0 PORT=8000
EXPOSE 8000
CMD ["python", "main.py"]
