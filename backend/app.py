import os
import csv
import io
from datetime import datetime, date, timedelta
from flask import Flask, jsonify, request, Response, send_from_directory
from flask_cors import CORS
from flask_sqlalchemy import SQLAlchemy
from sqlalchemy import func

db = SQLAlchemy()

class Customer(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), nullable=False)
    email = db.Column(db.String(180), unique=True, nullable=False)
    phone = db.Column(db.String(40), default="")
    organisation = db.Column(db.String(140), default="")
    created_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)
    requests = db.relationship("ServiceRequest", backref="customer", lazy=True)

class ServiceRequest(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(180), nullable=False)
    description = db.Column(db.Text, default="")
    status = db.Column(db.String(30), default="Pending", nullable=False)
    priority = db.Column(db.String(20), default="Medium", nullable=False)
    due_date = db.Column(db.Date, nullable=True)
    customer_id = db.Column(db.Integer, db.ForeignKey("customer.id"), nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)
    activities = db.relationship("Activity", backref="service_request", lazy=True,
                                 cascade="all, delete-orphan", order_by="Activity.created_at.desc()")

class Activity(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    request_id = db.Column(db.Integer, db.ForeignKey("service_request.id"), nullable=False)
    kind = db.Column(db.String(30), nullable=False)
    message = db.Column(db.String(500), nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)

def serialize_customer(c):
    return {"id": c.id, "name": c.name, "email": c.email, "phone": c.phone,
            "organisation": c.organisation, "created_at": c.created_at.isoformat()}

def serialize_activity(a):
    return {"id": a.id, "kind": a.kind, "message": a.message, "created_at": a.created_at.isoformat()}

def serialize_request(r):
    today = date.today()
    return {"id": r.id, "title": r.title, "description": r.description or "",
            "status": r.status, "priority": r.priority,
            "due_date": r.due_date.isoformat() if r.due_date else None,
            "is_overdue": bool(r.due_date and r.due_date < today and r.status != "Completed"),
            "customer_id": r.customer_id, "customer_name": r.customer.name if r.customer else "Unknown",
            "created_at": r.created_at.isoformat(),
            "activities": [serialize_activity(a) for a in r.activities]}

def add_activity(r, kind, message):
    db.session.add(Activity(request_id=r.id, kind=kind, message=message))

def valid_date(value):
    if value in (None, ""):
        return None
    try:
        return date.fromisoformat(value)
    except (TypeError, ValueError):
        raise ValueError("Due date must be a valid date in YYYY-MM-DD format.")

def create_app():
    app = Flask(__name__, static_folder="../frontend/dist", static_url_path="")
    database_url = os.getenv("DATABASE_URL", "sqlite:///relay_crm.db")
    if database_url.startswith("postgres://"):
        database_url = database_url.replace("postgres://", "postgresql+psycopg://", 1)
    elif database_url.startswith("postgresql://"):
        database_url = database_url.replace("postgresql://", "postgresql+psycopg://", 1)
    app.config["SQLALCHEMY_DATABASE_URI"] = database_url
    app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False
    app.config["SECRET_KEY"] = os.getenv("SECRET_KEY", "local-development-only")
    db.init_app(app)

    origins = os.getenv("CORS_ORIGINS", "*")
    CORS(app, resources={r"/api/*": {"origins": [x.strip() for x in origins.split(",")] if origins != "*" else "*"}})

    # Serve the built React application from this same Flask service.
    @app.get("/")
    def frontend_root():
        return send_from_directory(app.static_folder, "index.html")

    @app.get("/<path:asset_path>")
    def frontend_assets(asset_path):
        # API routes are handled above; unknown paths fall back to the SPA.
        candidate = os.path.join(app.static_folder, asset_path)
        if os.path.isfile(candidate):
            return send_from_directory(app.static_folder, asset_path)
        return send_from_directory(app.static_folder, "index.html")

    @app.get("/api/health")
    def health():
        return jsonify({"service": "Relay CRM API", "status": "ok"})

    @app.get("/api/customers")
    def get_customers():
        q = request.args.get("search", "").strip()
        query = Customer.query
        if q:
            like = f"%{q}%"
            query = query.filter(db.or_(Customer.name.ilike(like), Customer.email.ilike(like),
                                        Customer.organisation.ilike(like)))
        return jsonify([serialize_customer(c) for c in query.order_by(Customer.created_at.desc()).all()])

    @app.post("/api/customers")
    def create_customer():
        data = request.get_json(silent=True) or {}
        name, email = data.get("name", "").strip(), data.get("email", "").strip().lower()
        if not name or not email:
            return jsonify({"error": "Customer name and email are required."}), 400
        if Customer.query.filter_by(email=email).first():
            return jsonify({"error": "A customer with this email already exists."}), 409
        c = Customer(name=name, email=email, phone=data.get("phone", "").strip(),
                     organisation=data.get("organisation", "").strip())
        db.session.add(c)
        db.session.commit()
        return jsonify(serialize_customer(c)), 201

    @app.route("/api/customers/<int:customer_id>", methods=["PUT", "DELETE"])
    def customer_detail(customer_id):
        c = db.session.get(Customer, customer_id)
        if not c:
            return jsonify({"error": "Customer not found."}), 404
        if request.method == "DELETE":
            if c.requests:
                return jsonify({"error": "This customer has service requests. Delete or reassign them first."}), 409
            db.session.delete(c)
            db.session.commit()
            return jsonify({"message": "Customer deleted."})
        data = request.get_json(silent=True) or {}
        c.name = data.get("name", c.name).strip()
        c.email = data.get("email", c.email).strip().lower()
        c.phone = data.get("phone", c.phone).strip()
        c.organisation = data.get("organisation", c.organisation).strip()
        db.session.commit()
        return jsonify(serialize_customer(c))

    @app.get("/api/requests")
    def get_requests():
        q = request.args.get("search", "").strip()
        status = request.args.get("status", "").strip()
        query = ServiceRequest.query.join(Customer)
        if q:
            like = f"%{q}%"
            query = query.filter(db.or_(ServiceRequest.title.ilike(like),
                                        ServiceRequest.description.ilike(like), Customer.name.ilike(like)))
        if status:
            query = query.filter(ServiceRequest.status == status)
        return jsonify([serialize_request(r) for r in query.order_by(ServiceRequest.created_at.desc()).all()])

    @app.post("/api/requests")
    def create_request():
        data = request.get_json(silent=True) or {}
        title = data.get("title", "").strip()
        customer_id = data.get("customer_id")
        if not title or not customer_id:
            return jsonify({"error": "Request title and customer are required."}), 400
        if not db.session.get(Customer, customer_id):
            return jsonify({"error": "Selected customer does not exist."}), 400
        if data.get("status", "Pending") not in ["Pending", "In Progress", "Completed"]:
            return jsonify({"error": "Invalid status."}), 400
        if data.get("priority", "Medium") not in ["Low", "Medium", "High"]:
            return jsonify({"error": "Invalid priority."}), 400
        try:
            due = valid_date(data.get("due_date"))
        except ValueError as e:
            return jsonify({"error": str(e)}), 400
        r = ServiceRequest(title=title, description=data.get("description", "").strip(),
                           customer_id=customer_id, status=data.get("status", "Pending"),
                           priority=data.get("priority", "Medium"), due_date=due)
        db.session.add(r)
        db.session.flush()
        add_activity(r, "created", f'Request "{r.title}" was created.')
        db.session.commit()
        return jsonify(serialize_request(r)), 201

    @app.route("/api/requests/<int:request_id>", methods=["GET", "PUT", "DELETE"])
    def request_detail(request_id):
        r = db.session.get(ServiceRequest, request_id)
        if not r:
            return jsonify({"error": "Request not found."}), 404
        if request.method == "GET":
            return jsonify(serialize_request(r))
        if request.method == "DELETE":
            db.session.delete(r)
            db.session.commit()
            return jsonify({"message": "Request deleted."})
        data = request.get_json(silent=True) or {}
        old_status, old_priority = r.status, r.priority
        if "title" in data:
            if not data["title"].strip():
                return jsonify({"error": "Title cannot be empty."}), 400
            r.title = data["title"].strip()
        if "description" in data: r.description = data["description"].strip()
        if "customer_id" in data:
            if not db.session.get(Customer, data["customer_id"]):
                return jsonify({"error": "Selected customer does not exist."}), 400
            r.customer_id = data["customer_id"]
        if "status" in data:
            if data["status"] not in ["Pending", "In Progress", "Completed"]:
                return jsonify({"error": "Invalid status."}), 400
            r.status = data["status"]
        if "priority" in data:
            if data["priority"] not in ["Low", "Medium", "High"]:
                return jsonify({"error": "Invalid priority."}), 400
            r.priority = data["priority"]
        if "due_date" in data:
            try: r.due_date = valid_date(data["due_date"])
            except ValueError as e: return jsonify({"error": str(e)}), 400
        if old_status != r.status:
            add_activity(r, "status", f'Status changed from {old_status} to {r.status}.')
        if old_priority != r.priority:
            add_activity(r, "priority", f'Priority changed from {old_priority} to {r.priority}.')
        db.session.commit()
        return jsonify(serialize_request(r))

    @app.get("/api/requests/<int:request_id>/activity")
    def request_activity(request_id):
        r = db.session.get(ServiceRequest, request_id)
        if not r: return jsonify({"error": "Request not found."}), 404
        return jsonify([serialize_activity(a) for a in r.activities])

    @app.post("/api/requests/<int:request_id>/activity")
    def add_request_activity(request_id):
        r = db.session.get(ServiceRequest, request_id)
        if not r: return jsonify({"error": "Request not found."}), 404
        data = request.get_json(silent=True) or {}
        note = data.get("message", "").strip()
        if not note: return jsonify({"error": "Note cannot be empty."}), 400
        if len(note) > 500: return jsonify({"error": "Note must be 500 characters or fewer."}), 400
        add_activity(r, "note", note)
        db.session.commit()
        return jsonify(serialize_activity(r.activities[0])), 201

    @app.get("/api/dashboard")
    def dashboard():
        total = ServiceRequest.query.count()
        counts = {s: ServiceRequest.query.filter_by(status=s).count()
                  for s in ["Pending", "In Progress", "Completed"]}
        overdue = ServiceRequest.query.filter(ServiceRequest.due_date < date.today(),
                    ServiceRequest.status != "Completed").count()
        today = date.today()
        trend = []
        for offset in range(13, -1, -1):
            day = today - timedelta(days=offset)
            day_start = datetime.combine(day, datetime.min.time())
            next_day = day_start + timedelta(days=1)
            count = ServiceRequest.query.filter(
                ServiceRequest.created_at >= day_start,
                ServiceRequest.created_at < next_day
            ).count()
            trend.append({"date": day.strftime("%b %d"), "count": count})
        activity = Activity.query.order_by(Activity.created_at.desc()).limit(8).all()
        return jsonify({"total_requests": total, "total_customers": Customer.query.count(),
                        "pending": counts["Pending"], "in_progress": counts["In Progress"],
                        "completed": counts["Completed"], "overdue": overdue,
                        "trend": trend, "latest_activity": [serialize_activity(a) for a in activity]})


    @app.get("/api/analytics")
    def analytics():
        """Read-only analytics calculated from existing CRM records."""
        period = request.args.get("period", "30d").lower()
        today = date.today()
        if period == "7d":
            start_day = today - timedelta(days=6)
        elif period == "30d":
            start_day = today - timedelta(days=29)
        elif period == "90d":
            start_day = today - timedelta(days=89)
        elif period == "12m":
            start_day = today.replace(day=1) - timedelta(days=365)
        elif period == "all":
            start_day = None
        else:
            return jsonify({"error": "Period must be 7d, 30d, 90d, 12m or all."}), 400

        request_query = ServiceRequest.query
        customer_query = Customer.query
        if start_day:
            start_at = datetime.combine(start_day, datetime.min.time())
            request_query = request_query.filter(ServiceRequest.created_at >= start_at)
            customer_query = customer_query.filter(Customer.created_at >= start_at)

        total_requests = request_query.count()
        status_counts = {
            status: request_query.filter(ServiceRequest.status == status).count()
            for status in ["Pending", "In Progress", "Completed"]
        }
        priority_counts = {
            priority: request_query.filter(ServiceRequest.priority == priority).count()
            for priority in ["Low", "Medium", "High"]
        }
        overdue_count = request_query.filter(
            ServiceRequest.due_date < today,
            ServiceRequest.status != "Completed"
        ).count()
        total_customers = customer_query.count()
        completed = status_counts["Completed"]
        completion_rate = round((completed / total_requests) * 100, 1) if total_requests else 0

        # Use daily buckets for short ranges and monthly buckets for longer ranges.
        if period in ("7d", "30d", "90d"):
            bucket_days = 7 if period == "7d" else (30 if period == "30d" else 90)
            trend_start = today - timedelta(days=bucket_days - 1)
            trend = []
            for offset in range(bucket_days - 1, -1, -1):
                day = today - timedelta(days=offset)
                day_start = datetime.combine(day, datetime.min.time())
                next_day = day_start + timedelta(days=1)
                count = request_query.filter(
                    ServiceRequest.created_at >= day_start,
                    ServiceRequest.created_at < next_day
                ).count()
                trend.append({"label": day.strftime("%d %b"), "requests": count})
        else:
            trend = []
            month_start = today.replace(day=1)
            for offset in range(11, -1, -1):
                year = month_start.year
                month = month_start.month - offset
                while month <= 0:
                    month += 12
                    year -= 1
                bucket_start = date(year, month, 1)
                next_month = date(year + (month == 12), 1 if month == 12 else month + 1, 1)
                count = request_query.filter(
                    ServiceRequest.created_at >= datetime.combine(bucket_start, datetime.min.time()),
                    ServiceRequest.created_at < datetime.combine(next_month, datetime.min.time())
                ).count()
                trend.append({"label": bucket_start.strftime("%b %y"), "requests": count})

        top_customers = db.session.query(
            Customer.name, func.count(ServiceRequest.id).label("request_count")
        ).join(ServiceRequest, ServiceRequest.customer_id == Customer.id)
        if start_day:
            top_customers = top_customers.filter(ServiceRequest.created_at >= datetime.combine(start_day, datetime.min.time()))
        top_customers = top_customers.group_by(Customer.id, Customer.name).order_by(
            func.count(ServiceRequest.id).desc()
        ).limit(5).all()

        comparison = None
        if start_day:
            # Compare against the immediately preceding period of equal length.
            period_days = (today - start_day).days + 1
            previous_start = start_day - timedelta(days=period_days)
            previous_end = start_day - timedelta(days=1)
            previous_start_at = datetime.combine(previous_start, datetime.min.time())
            previous_end_at = datetime.combine(start_day, datetime.min.time())
            previous_requests = ServiceRequest.query.filter(
                ServiceRequest.created_at >= previous_start_at,
                ServiceRequest.created_at < previous_end_at
            )
            previous_total = previous_requests.count()
            previous_completed = previous_requests.filter(
                ServiceRequest.status == "Completed"
            ).count()
            previous_customers = Customer.query.filter(
                Customer.created_at >= previous_start_at,
                Customer.created_at < previous_end_at
            ).count()
            previous_rate = round((previous_completed / previous_total) * 100, 1) if previous_total else 0

            def percent_change(current, previous):
                if previous == 0:
                    return 100.0 if current > 0 else 0.0
                return round(((current - previous) / previous) * 100, 1)

            comparison = {
                "start_date": previous_start.isoformat(),
                "end_date": previous_end.isoformat(),
                "total_requests": previous_total,
                "total_customers": previous_customers,
                "completed": previous_completed,
                "completion_rate": previous_rate,
                "requests_change": percent_change(total_requests, previous_total),
                "customers_change": percent_change(total_customers, previous_customers),
                "completed_change": percent_change(completed, previous_completed),
                "completion_rate_change": round(completion_rate - previous_rate, 1)
            }

        # Resolution durations use recorded status-history timestamps only.
        # Completed records without a matching activity timestamp are excluded, never estimated.
        completed_requests = request_query.filter(ServiceRequest.status == "Completed").all()
        resolution_records = []
        untracked_completed = 0
        for completed_request in completed_requests:
            completion_activity = Activity.query.filter(
                Activity.request_id == completed_request.id,
                Activity.kind == "status",
                Activity.message.like("%to Completed.")
            ).order_by(Activity.created_at.desc()).first()
            if not completion_activity:
                untracked_completed += 1
                continue
            duration_minutes = max(
                0.0,
                (completion_activity.created_at - completed_request.created_at).total_seconds() / 60
            )
            resolution_records.append({
                "request_id": completed_request.id,
                "title": completed_request.title,
                "customer_name": completed_request.customer.name if completed_request.customer else "Unknown",
                "minutes": round(duration_minutes, 1),
                "hours": round(duration_minutes / 60, 1),
                "created_at": completed_request.created_at
            })

        resolution_minutes = [record["minutes"] for record in resolution_records]
        average_minutes = sum(resolution_minutes) / len(resolution_minutes) if resolution_minutes else None
        fastest_minutes = min(resolution_minutes) if resolution_minutes else None
        longest_minutes = max(resolution_minutes) if resolution_minutes else None
        resolution_time = {
            "resolved_count": len(resolution_records),
            "untracked_completed": untracked_completed,
            "average_minutes": round(average_minutes, 1) if average_minutes is not None else None,
            "fastest_minutes": round(fastest_minutes, 1) if fastest_minutes is not None else None,
            "longest_minutes": round(longest_minutes, 1) if longest_minutes is not None else None,
            "average_hours": round(average_minutes / 60, 1) if average_minutes is not None else None,
            "fastest_hours": round(fastest_minutes / 60, 1) if fastest_minutes is not None else None,
            "longest_hours": round(longest_minutes / 60, 1) if longest_minutes is not None else None,
            "trend": []
        }

        # Group average resolution time by request creation date, matching the report period.
        if period in ("7d", "30d", "90d"):
            resolution_buckets = [(today - timedelta(days=offset), (today - timedelta(days=offset)).strftime("%d %b"))
                                 for offset in range((7 if period == "7d" else 30 if period == "30d" else 90) - 1, -1, -1)]
        else:
            month_start = today.replace(day=1)
            resolution_buckets = []
            for offset in range(11, -1, -1):
                year, month = month_start.year, month_start.month - offset
                while month <= 0:
                    month += 12
                    year -= 1
                bucket_day = date(year, month, 1)
                resolution_buckets.append((bucket_day, bucket_day.strftime("%b %y")))
        for bucket_day, bucket_label in resolution_buckets:
            next_bucket = (bucket_day + timedelta(days=1)) if period in ("7d", "30d", "90d") else (
                date(bucket_day.year + (bucket_day.month == 12), 1 if bucket_day.month == 12 else bucket_day.month + 1, 1)
            )
            bucket_values = [
                record["minutes"] for record in resolution_records
                if bucket_day <= record["created_at"].date() < next_bucket
            ]
            resolution_time["trend"].append({
                "label": bucket_label,
                "resolved": len(bucket_values),
                "average_minutes": round(sum(bucket_values) / len(bucket_values), 1) if bucket_values else None,
                "average_hours": round((sum(bucket_values) / len(bucket_values)) / 60, 1) if bucket_values else None
            })

        return jsonify({
            "period": period,
            "start_date": start_day.isoformat() if start_day else None,
            "end_date": today.isoformat(),
            "total_requests": total_requests,
            "total_customers": total_customers,
            "pending": status_counts["Pending"],
            "in_progress": status_counts["In Progress"],
            "completed": completed,
            "overdue": overdue_count,
            "completion_rate": completion_rate,
            "priorities": priority_counts,
            "trend": trend,
            "top_customers": [{"name": name, "requests": count} for name, count in top_customers],
            "comparison": comparison,
            "resolution_time": resolution_time
        })


    @app.post("/api/assistant")
    def crm_assistant():
        data = request.get_json(silent=True) or {}
        question = (data.get("question") or "").strip()
        if not question:
            return jsonify({"error": "Please enter a question."}), 400
        if len(question) > 300:
            return jsonify({"error": "Please keep your question under 300 characters."}), 400

        q = question.lower()
        today = date.today()
        base = ServiceRequest.query.join(Customer)
        rows = []
        title = "CRM database results"

        if any(x in q for x in ["overdue", "late", "past due"]):
            found = base.filter(ServiceRequest.due_date < today, ServiceRequest.status != "Completed").order_by(ServiceRequest.due_date.asc()).limit(20).all()
            title = "Overdue requests"
            rows = [{"title": r.title, "customer": r.customer.name, "status": r.status, "priority": r.priority, "due_date": r.due_date.isoformat() if r.due_date else None} for r in found]
            answer = f"There are {len(found)} overdue request(s) shown below." if found else "There are no overdue requests in your CRM."
        elif "high priority" in q or "urgent" in q:
            found = base.filter(ServiceRequest.priority == "High", ServiceRequest.status != "Completed").order_by(ServiceRequest.created_at.desc()).limit(20).all()
            title = "High-priority open requests"
            rows = [{"title": r.title, "customer": r.customer.name, "status": r.status, "priority": r.priority, "due_date": r.due_date.isoformat() if r.due_date else None} for r in found]
            answer = f"I found {len(found)} open high-priority request(s)." if found else "There are no open high-priority requests."
        elif "request" in q and any(x in q for x in ["pending", "in progress", "completed", "all"]):
            status = "In Progress" if "in progress" in q else ("Pending" if "pending" in q else ("Completed" if "completed" in q else None))
            query = base.filter(ServiceRequest.status == status) if status else base
            found = query.order_by(ServiceRequest.created_at.desc()).limit(20).all()
            title = f"{status or 'All'} requests"
            rows = [{"title": r.title, "customer": r.customer.name, "status": r.status, "priority": r.priority, "due_date": r.due_date.isoformat() if r.due_date else None} for r in found]
            count = query.count()
            answer = f"There are {count} {status.lower() if status else 'total'} request(s). Showing up to 20 below."
        elif "customer" in q and any(x in q for x in ["how many", "total", "count", "number"]):
            count = Customer.query.count()
            answer = f"There are {count} customer(s) in your CRM."
            title = "Customer summary"
        elif "request" in q and any(x in q for x in ["how many", "total", "count", "number"]):
            total = ServiceRequest.query.count()
            pending = ServiceRequest.query.filter_by(status="Pending").count()
            progress = ServiceRequest.query.filter_by(status="In Progress").count()
            complete = ServiceRequest.query.filter_by(status="Completed").count()
            overdue = ServiceRequest.query.filter(ServiceRequest.due_date < today, ServiceRequest.status != "Completed").count()
            answer = f"You have {total} requests in total: {pending} pending, {progress} in progress, {complete} completed, and {overdue} overdue."
            title = "Request summary"
        else:
            term = question.strip(" ?.!") 
            customers = Customer.query.filter(db.or_(Customer.name.ilike(f"%{term}%"), Customer.organisation.ilike(f"%{term}%"), Customer.email.ilike(f"%{term}%"))).limit(8).all()
            matched = base.filter(db.or_(ServiceRequest.title.ilike(f"%{term}%"), ServiceRequest.description.ilike(f"%{term}%"), Customer.name.ilike(f"%{term}%"), Customer.organisation.ilike(f"%{term}%"))).order_by(ServiceRequest.created_at.desc()).limit(15).all()
            if customers:
                title = "Matching customers"
                rows = [{"name": c.name, "organisation": c.organisation, "email": c.email, "phone": c.phone, "open_requests": sum(1 for r in c.requests if r.status != "Completed")} for c in customers]
                answer = f"I found {len(customers)} matching customer(s). Their contact details and open request counts are below."
            elif matched:
                title = "Matching requests"
                rows = [{"title": r.title, "customer": r.customer.name, "status": r.status, "priority": r.priority, "due_date": r.due_date.isoformat() if r.due_date else None} for r in matched]
                answer = f"I found {len(matched)} matching request(s)."
            else:
                answer = "I couldn't find a matching customer or request. Try a customer name, organisation, request title, or ask for pending, completed, high-priority or overdue requests."
        return jsonify({"answer": answer, "title": title, "results": rows})

    @app.get("/api/export/requests.csv")
    def export_requests():
        output = io.StringIO()
        writer = csv.writer(output)
        writer.writerow(["ID", "Title", "Customer", "Status", "Priority", "Due date", "Overdue", "Created"])
        for r in ServiceRequest.query.join(Customer).order_by(ServiceRequest.created_at.desc()).all():
            writer.writerow([r.id, r.title, r.customer.name, r.status, r.priority,
                             r.due_date.isoformat() if r.due_date else "",
                             "Yes" if r.due_date and r.due_date < date.today() and r.status != "Completed" else "No",
                             r.created_at.isoformat()])
        return Response("\ufeff" + output.getvalue(), mimetype="text/csv",
                        headers={"Content-Disposition": "attachment; filename=relay-requests.csv"})

    with app.app_context():
        db.create_all()
    return app

app = create_app()

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.getenv("PORT", 5000)), debug=os.getenv("FLASK_DEBUG") == "1")
