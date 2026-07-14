from flask import Flask, request, jsonify
from flask_cors import CORS
from pymongo import MongoClient, ASCENDING
from pymongo.errors import DuplicateKeyError
from bson import ObjectId
from datetime import datetime, timedelta
import os

app = Flask(__name__)

# ── CORS ───────────────────────────────────────────────────────────────────────
CORS(app, resources={r"/api/*": {"origins": os.getenv("ALLOWED_ORIGINS", "*")}})

# ── Database ───────────────────────────────────────────────────────────────────

MONGO_URI = os.getenv("MONGO_URI", "mongodb://localhost:27017")
MONGO_DB   = os.getenv("MONGO_DB",  "libratrack")

client = MongoClient(MONGO_URI)
db     = client[MONGO_DB]

books_col   = db["books"]
members_col = db["members"]
borrows_col = db["borrows"]


def init_db():
    """Create indexes and seed data if collections are empty."""
    books_col.create_index([("isbn", ASCENDING)], unique=True)
    members_col.create_index([("email", ASCENDING)], unique=True)

    if books_col.count_documents({}) == 0:
        seed_books = [
            {"title": "The Great Gatsby",      "author": "F. Scott Fitzgerald", "isbn": "9780743273565", "genre": "Fiction",     "quantity": 3, "available": 3},
            {"title": "To Kill a Mockingbird", "author": "Harper Lee",          "isbn": "9780061935466", "genre": "Fiction",     "quantity": 2, "available": 2},
            {"title": "1984",                  "author": "George Orwell",       "isbn": "9780451524935", "genre": "Dystopian",   "quantity": 4, "available": 4},
            {"title": "Clean Code",            "author": "Robert C. Martin",    "isbn": "9780132350884", "genre": "Technology",  "quantity": 2, "available": 2},
            {"title": "Sapiens",               "author": "Yuval Noah Harari",   "isbn": "9780062316097", "genre": "Non-Fiction", "quantity": 3, "available": 3},
            {"title": "The Alchemist",         "author": "Paulo Coelho",        "isbn": "9780062315007", "genre": "Fiction",     "quantity": 5, "available": 5},
            {"title": "Python Crash Course",   "author": "Eric Matthes",        "isbn": "9781593279288", "genre": "Technology",  "quantity": 2, "available": 2},
            {"title": "Atomic Habits",         "author": "James Clear",         "isbn": "9780735211292", "genre": "Self-Help",   "quantity": 3, "available": 3},
        ]
        today = datetime.utcnow().strftime("%Y-%m-%d")
        for b in seed_books:
            b["added_on"] = today
        books_col.insert_many(seed_books)

    if members_col.count_documents({}) == 0:
        today = datetime.utcnow().strftime("%Y-%m-%d")
        members_col.insert_many([
            {"name": "Aarav Sharma", "email": "aarav@example.com", "phone": "9876543210", "joined_on": today},
            {"name": "Priya Reddy",  "email": "priya@example.com", "phone": "9876543211", "joined_on": today},
            {"name": "Ravi Kumar",   "email": "ravi@example.com",  "phone": "9876543212", "joined_on": today},
        ])


# ── Helpers ────────────────────────────────────────────────────────────────────

def serialize(doc):
    """Convert a MongoDB document to a JSON-safe dict."""
    if doc is None:
        return None
    doc = dict(doc)
    doc["id"] = str(doc.pop("_id"))
    return doc


def today_str():
    return datetime.utcnow().strftime("%Y-%m-%d")


# ── Routes: Books ──────────────────────────────────────────────────────────────

@app.route("/api/books", methods=["GET"])
def list_books():
    q = request.args.get("q", "").strip()
    query = {}
    if q:
        regex = {"$regex": q, "$options": "i"}
        query = {"$or": [{"title": regex}, {"author": regex}, {"genre": regex}]}
    books = [serialize(b) for b in books_col.find(query).sort("title", ASCENDING)]
    return jsonify(books)


@app.route("/api/books", methods=["POST"])
def add_book():
    data = request.json or {}
    title    = (data.get("title")    or "").strip()
    author   = (data.get("author")   or "").strip()
    isbn     = (data.get("isbn")     or "").strip()
    genre    = (data.get("genre")    or "").strip()
    quantity = int(data.get("quantity") or 1)

    if not title or not author or not isbn:
        return jsonify({"error": "title, author, and isbn are required"}), 400

    doc = {
        "title": title, "author": author, "isbn": isbn,
        "genre": genre, "quantity": quantity, "available": quantity,
        "added_on": today_str(),
    }
    try:
        books_col.insert_one(doc)
        return jsonify({"message": "Book added successfully"}), 201
    except DuplicateKeyError:
        return jsonify({"error": "ISBN already exists"}), 400


@app.route("/api/books/<book_id>", methods=["DELETE"])
def delete_book(book_id):
    try:
        oid = ObjectId(book_id)
    except Exception:
        return jsonify({"error": "Invalid book id"}), 400

    active = borrows_col.count_documents({"book_id": book_id, "status": "borrowed"})
    if active:
        return jsonify({"error": "Cannot delete — book is currently borrowed"}), 400

    result = books_col.delete_one({"_id": oid})
    if result.deleted_count == 0:
        return jsonify({"error": "Book not found"}), 404
    return jsonify({"message": "Book deleted"})


# ── Routes: Members ────────────────────────────────────────────────────────────

@app.route("/api/members", methods=["GET"])
def list_members():
    members = [serialize(m) for m in members_col.find().sort("name", ASCENDING)]
    return jsonify(members)


@app.route("/api/members", methods=["POST"])
def add_member():
    data  = request.json or {}
    name  = (data.get("name")  or "").strip()
    email = (data.get("email") or "").strip()
    phone = (data.get("phone") or "").strip()

    if not name or not email:
        return jsonify({"error": "name and email are required"}), 400

    doc = {"name": name, "email": email, "phone": phone, "joined_on": today_str()}
    try:
        members_col.insert_one(doc)
        return jsonify({"message": "Member registered"}), 201
    except DuplicateKeyError:
        return jsonify({"error": "Email already registered"}), 400


@app.route("/api/members/<member_id>", methods=["DELETE"])
def delete_member(member_id):
    active = borrows_col.count_documents({"member_id": member_id, "status": "borrowed"})
    if active:
        return jsonify({"error": "Member has unreturned books"}), 400

    try:
        oid = ObjectId(member_id)
    except Exception:
        return jsonify({"error": "Invalid member id"}), 400

    result = members_col.delete_one({"_id": oid})
    if result.deleted_count == 0:
        return jsonify({"error": "Member not found"}), 404
    return jsonify({"message": "Member removed"})


# ── Routes: Borrows ────────────────────────────────────────────────────────────

@app.route("/api/borrow", methods=["POST"])
def borrow_book():
    data      = request.json or {}
    book_id   = str(data.get("book_id",   ""))
    member_id = str(data.get("member_id", ""))

    try:
        book_oid = ObjectId(book_id)
    except Exception:
        return jsonify({"error": "Invalid book id"}), 400

    book = books_col.find_one({"_id": book_oid})
    if not book:
        return jsonify({"error": "Book not found"}), 404
    if book["available"] <= 0:
        return jsonify({"error": "No copies available"}), 400

    due = (datetime.utcnow() + timedelta(days=14)).strftime("%Y-%m-%d")
    doc = {
        "book_id":     book_id,
        "member_id":   member_id,
        "borrow_date": today_str(),
        "due_date":    due,
        "return_date": None,
        "status":      "borrowed",
    }
    borrows_col.insert_one(doc)
    books_col.update_one({"_id": book_oid}, {"$inc": {"available": -1}})
    return jsonify({"message": "Book issued", "due_date": due}), 201


@app.route("/api/return/<borrow_id>", methods=["POST"])
def return_book(borrow_id):
    try:
        borrow_oid = ObjectId(borrow_id)
    except Exception:
        return jsonify({"error": "Invalid borrow id"}), 400

    borrow = borrows_col.find_one({"_id": borrow_oid})
    if not borrow or borrow["status"] == "returned":
        return jsonify({"error": "Invalid or already returned"}), 400

    borrows_col.update_one(
        {"_id": borrow_oid},
        {"$set": {"status": "returned", "return_date": today_str()}}
    )
    try:
        book_oid = ObjectId(borrow["book_id"])
        books_col.update_one({"_id": book_oid}, {"$inc": {"available": 1}})
    except Exception:
        pass
    return jsonify({"message": "Book returned successfully"})


@app.route("/api/borrows", methods=["GET"])
def list_borrows():
    pipeline = [
        {"$addFields": {"book_oid":   {"$toObjectId": "$book_id"},
                        "member_oid": {"$toObjectId": "$member_id"}}},
        {"$lookup": {"from": "books",   "localField": "book_oid",   "foreignField": "_id", "as": "book"}},
        {"$lookup": {"from": "members", "localField": "member_oid", "foreignField": "_id", "as": "member"}},
        {"$unwind": {"path": "$book",   "preserveNullAndEmptyArrays": True}},
        {"$unwind": {"path": "$member", "preserveNullAndEmptyArrays": True}},
        {"$sort":   {"borrow_date": -1}},
        {"$project": {
            "book_id": 1, "member_id": 1,
            "title":       "$book.title",
            "author":      "$book.author",
            "member_name": "$member.name",
            "borrow_date": 1, "due_date": 1, "return_date": 1, "status": 1,
        }},
    ]
    rows = list(borrows_col.aggregate(pipeline))
    today = today_str()
    result = []
    for r in rows:
        r = serialize(r)
        r["overdue"] = (
            r.get("status") == "borrowed" and
            bool(r.get("due_date")) and
            r["due_date"] < today
        )
        result.append(r)
    return jsonify(result)


@app.route("/api/stats")
def stats():
    total_books   = sum(b.get("quantity", 0)  for b in books_col.find({}, {"quantity": 1}))
    avail_books   = sum(b.get("available", 0) for b in books_col.find({}, {"available": 1}))
    total_members = members_col.count_documents({})
    active_loans  = borrows_col.count_documents({"status": "borrowed"})
    today         = today_str()
    overdue       = borrows_col.count_documents({"status": "borrowed", "due_date": {"$lt": today}})
    return jsonify({
        "total_books":   total_books,
        "avail_books":   avail_books,
        "total_members": total_members,
        "active_loans":  active_loans,
        "overdue":       overdue,
    })


@app.route("/health")
def health():
    try:
        client.admin.command("ping")
        return jsonify({"status": "healthy", "db": "connected"})
    except Exception as e:
        return jsonify({"status": "unhealthy", "db": str(e)}), 503


# ── Entry Point ────────────────────────────────────────────────────────────────

if __name__ == "__main__":
    init_db()
    app.run(host="0.0.0.0", port=5000, debug=False)
