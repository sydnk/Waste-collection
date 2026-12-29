import getpass
import re

from sqlalchemy import or_, select

from app.database import get_session_factory
from app.models import User
from app.security import hash_password


def main() -> None:
    full_name = " ".join(input("Administrator full name: ").split())
    phone = re.sub(r"[\s()-]", "", input("Administrator phone: "))
    email = input("Administrator email (optional): ").strip().lower() or None
    password = getpass.getpass("Administrator password (minimum 12 characters): ")
    confirmation = getpass.getpass("Confirm password: ")

    if len(full_name) < 2:
        raise SystemExit("Enter a full name of at least two characters.")
    if not re.fullmatch(r"\+?[0-9]{7,15}", phone):
        raise SystemExit("Enter a valid phone number.")
    if len(password) < 12:
        raise SystemExit("Administrator passwords must contain at least 12 characters.")
    if password != confirmation:
        raise SystemExit("Passwords do not match.")

    with get_session_factory()() as session:
        existing = session.scalar(
            select(User).where(
                or_(User.phone == phone, User.email == email) if email else User.phone == phone
            )
        )
        if existing:
            raise SystemExit("An account already uses that phone number or email.")
        admin = User(
            full_name=full_name,
            phone=phone,
            email=email,
            role="admin",
            password_hash=hash_password(password),
            approval_status="approved",
            is_active=True,
        )
        session.add(admin)
        session.commit()
    print("Administrator account created.")


if __name__ == "__main__":
    main()
