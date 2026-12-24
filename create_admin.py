
from getpass import getpass

from sqlalchemy.orm import Session

from backend.app.database import SessionLocal
from backend.app.models.admin import Admin
from backend.app.utils.security import hash_password


def create_admin():

    db: Session = SessionLocal()

    try:
        print("\n===== HireFlow Admin Setup =====\n")

        full_name = input("Admin full name: ").strip()
        email = input("Admin email: ").strip().lower()

        if not full_name or not email:
            print("Name and email are required.")
            return

        existing_admin = db.query(Admin).filter(
            Admin.email == email
        ).first()

        if existing_admin:
            print("An admin with this email already exists.")
            return

        password = getpass("Create admin password: ")
        confirm_password = getpass("Confirm admin password: ")

        if len(password) < 8:
            print("Password must contain at least 8 characters.")
            return

        if password != confirm_password:
            print("Passwords do not match.")
            return

        admin = Admin(
            full_name=full_name,
            email=email,
            password_hash=hash_password(password),
            role="admin"
        )

        db.add(admin)
        db.commit()
        db.refresh(admin)

        print("\nAdmin account created successfully!")
        print(f"Admin ID: {admin.id}")
        print(f"Admin Email: {admin.email}")
        print(f"Role: {admin.role}")

    except Exception as error:
        db.rollback()
        print(f"Admin creation failed: {error}")

    finally:
        db.close()


if __name__ == "__main__":
    create_admin()
