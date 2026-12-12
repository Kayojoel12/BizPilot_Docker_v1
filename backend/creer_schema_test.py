import os
from sqlalchemy.engine import make_url

url = make_url(os.environ["DATABASE_URL"])
os.environ["DATABASE_URL"] = url.set(
    database="bizpilot_test_db"
).render_as_string(hide_password=False)

import app.models
from app.database import Base, engine

Base.metadata.create_all(bind=engine)
print("Schema de test cree avec succes")
