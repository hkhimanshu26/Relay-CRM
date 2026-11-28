from datetime import datetime, timedelta, date
from app import app, db, Customer, ServiceRequest, Activity
import random

with app.app_context():
    db.drop_all()
    db.create_all()
    names = [
        ("Aarav Sharma", "aarav@example.com", "Northstar Labs"),
        ("Priya Verma", "priya@example.com", "BrightPath"),
        ("Rohan Mehta", "rohan@example.com", "CloudNine"),
        ("Ananya Singh", "ananya@example.com", "PixelWorks"),
        ("Kabir Patel", "kabir@example.com", "Evergreen Co."),
        ("Isha Gupta", "isha@example.com", "Nova Systems"),
    ]
    customers = []
    for name, email, org in names:
        c = Customer(name=name, email=email, phone="+91 98765 43210", organisation=org,
                     created_at=datetime.utcnow() - timedelta(days=random.randint(15, 60)))
        db.session.add(c)
        customers.append(c)
    db.session.flush()

    samples = [
        ("Website login issue", "Users are unable to sign in after password reset.", "In Progress", "High", 1),
        ("Update billing details", "Customer needs updated invoice information.", "Pending", "Medium", 2),
        ("API integration support", "Help configure webhook events.", "Completed", "High", 3),
        ("Dashboard loading slowly", "Investigate slow analytics page.", "In Progress", "High", 4),
        ("Add new team members", "Provision access for three colleagues.", "Pending", "Low", 5),
        ("Email notifications", "Notifications are not being received.", "Pending", "Medium", 6),
        ("Export report request", "Need a monthly CSV report.", "Completed", "Low", 1),
        ("Mobile layout issue", "Navigation overlaps on smaller screens.", "In Progress", "Medium", 2),
        ("Account access", "Help restore access for a team member.", "Pending", "High", 3),
        ("Data import assistance", "Import historical customer records.", "Completed", "Medium", 4),
        ("Payment confirmation", "Confirm recent payment status.", "Pending", "Low", 5),
        ("Custom field request", "Add an industry field to customer profiles.", "In Progress", "Medium", 6),
        ("Password reset email", "Reset email link is expiring too soon.", "Completed", "High", 2),
        ("Quarterly usage report", "Prepare usage summary for review.", "Pending", "Medium", 3),
    ]
    for i, (title, desc, status, priority, cid) in enumerate(samples):
        created = datetime.utcnow() - timedelta(days=13-i)
        due = date.today() + timedelta(days=(i % 7) - 3)
        if status == "Completed":
            due = date.today() - timedelta(days=1)
        r = ServiceRequest(title=title, description=desc, status=status, priority=priority,
                           customer_id=cid, due_date=due, created_at=created)
        db.session.add(r)
        db.session.flush()
        db.session.add(Activity(request_id=r.id, kind="created",
                                message=f'Request "{title}" was created.',
                                created_at=created))
        if status != "Pending":
            db.session.add(Activity(request_id=r.id, kind="status",
                                    message=f'Status changed from Pending to {status}.',
                                    created_at=created + timedelta(hours=2)))
    db.session.commit()
    print("Relay CRM demo data created.")
