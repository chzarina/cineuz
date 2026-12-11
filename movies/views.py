import json
import os
from django.contrib.auth import authenticate,login,logout
from django.contrib.auth.models import User
from django.shortcuts import render, get_object_or_404
from django.views.decorators.csrf import ensure_csrf_cookie
from django.http import JsonResponse, FileResponse,Http404
from django.views.decorators.http import require_GET, require_http_methods, require_POST

from .models import GENRES,MOODS,Movie, Comment,Watchlist


def size_text(file):
    """ Fayl hajmini '850 MB' yoki '2.1 GB' ko'rinishda qaytaradi."""
    try:
        mb = file.size / (1024*1024)
    except OSError:
        return "-"
    return f"{mb/ 1024:.1f} GB" if mb >= 1024 else f"{mb : .0f} MB"


def error(message, status = 400):
    return JsonResponse({"error": message}, status=status)

def get_json(request):
    """Brouzer yuborgan JSON ni Python lug'atiga aylantiradi (xato bo'lsa bo'sh lug'at)"""
    try:
        data = json.loads(request.body or "{}")

    except ValueError:
        return{}
    return data if isinstance(data,dict) else {}

def user_to_dict(user):
    return {
        "name": user.first_name or user.username,
        "isStaff": user.is_staff,

    }    

def comment_to_dict(comment):
    return {
        "id": comment.id,
        "author": comment.user.first_name or comment.user.username,
        "rating": comment.rating,
        "text": comment.text,
        "spoiler": comment.spoiler,
        "time": comment.created_at.strftime("%d.%m.%Y %H:%M"),
    }

@require_GET
def me(request):
    """Hozir kim kirgan va qaysi kinolarni saqlagan"""
    if not request.user.is_authenticated:
        return JsonResponse({"user":None, "watchlist":[]})
    saved = Watchlist.objects.filter(user=request.user).values_list("movie_id", flat=True)
    return JsonResponse({"user":user_to_dict(request.user),"watchlist":list(saved)})


@require_POST
def register(request):
    data = get_json(request)
    username = str(data.get("username","")).strip()
    password = str(data.get("password",""))

    if not 3 <= len(username) <= 150 or len(password) < 6:
        return error("Login 3 tadan 150 tagacha , parol kamida 6 ta belgidan iborat bo'lishi kerak.")
    if User.objects.filter(username__iexact =username).exists():
        return error("Bu login band")

    user = User.objects.create_user(username=username, password=password, first_name= str(data.get("name","")).strip()[:150])
    login(request, user)
    return JsonResponse({"ok": True})

@require_POST
def login_view(request):
    data = get_json(request)
    user = authenticate(request, username = str(data.get("username","")).strip(), password = str(data.get("password","")))
    if user is None:
        return error("Login yoki parol noto'g'ri.")
    login(request,user)
    return JsonResponse({"ok": True})

@require_POST
def logout_view(request):
    logout(request)
    return JsonResponse({"ok":True})



def movie_to_dict(movie):
    return {
        "id": movie.id,
        "title" : movie.title,
        "year": movie.year,
        "duration": movie.duration,
        "size": size_text(movie.video),
        "genre": movie.genre,
        "mood" : movie.mood,
        "rating": movie.rating,
        "is_featured": movie.is_featured,
        "hook": movie.hook or movie.description[:95],
        "description": movie.description,
        "facts": [line for line in (movie.facts or "").splitlines() if line.strip()],
        "poster":movie.poster.url if movie.poster  else "/static/img/no-poster.svg",
        "trailerUrl": f"/api/video/{movie.id}/trailer/" if movie.trailer else "",
        "video":f"/api/video/{movie.id}/full/" if movie.video else "",


    }

@ensure_csrf_cookie
def index(request):
    return render(request, "index.html")


@require_GET
def movie_list(request):
    movies = Movie.objects.order_by("-created_at")
    return JsonResponse({"movies": [movie_to_dict(m) for m in movies],
                        "genres": GENRES,
                        "moods": MOODS,})


@require_http_methods(["GET","POST"])
def comments(request, movie_id):
    movie = get_object_or_404(Movie, id=movie_id)

    if request.method == "POST":
        if not request.user.is_authenticated:
            return error("Izoh yozish uchun tizimga kiring.", 401)
        data = get_json((request))
        text = str(data.get("text","")).strip()
        try:
            rating = int(data.get("rating",5))
        except (TypeError, ValueError):
            rating = 0
        if not text or len(text) > 2000 or not 1 <= rating <= 5:
            return error("Izoh matni (2000 belgigacha) va 1-5 oralig'dagi baho bo'lishi kerak ")

        Comment.objects.create(movie = movie, user= request.user, rating = rating, text = text, spoiler = bool(data.get("spoiler")))
    items = movie.comments.select_related("user").order_by("-created_at")
    return JsonResponse({"comments":[comment_to_dict(c) for c in items]})


@require_POST
def toggle_watchlist(request,movie_id):
    if not request.user.is_authenticated:
        return error("Avval tizimga kiring.", 401)
    movie = get_object_or_404(Movie, id = movie_id)

    item, created = Watchlist.objects.get_or_create(user = request.user, movie=movie)
    if not created:
        item.delete()

    saved = Watchlist.objects.filter(user = request.user).values_list("movie_id", flat=True)
    return JsonResponse({"watchlist": list(saved)})

@require_GET
def stream_video(request, movie_id, kind):
    movie = get_object_or_404(Movie, id = movie_id)

    if kind == "trailer":
        field = movie.trailer

    elif kind == "full":
        field = movie.video 

    else:
        raise Http404("Noto'g'ri video turi")

    if not field or not field.storage.exists(field.name):
        raise Http404("Video fayl topilmadi")

    ext = os.path.splitext(field.name)[1].lower()
    content_type = "video/mp4" if ext == ".mp4" else "application/octet-stream"

    return FileResponse(field.open("rb"), content_type =content_type)      






