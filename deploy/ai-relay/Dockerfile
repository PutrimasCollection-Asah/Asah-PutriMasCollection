FROM python:3.12-slim
RUN pip install --no-cache-dir websockets==15.0.1
COPY connect.py /opt/connect.py
USER 1000
CMD ["python", "/opt/connect.py"]
