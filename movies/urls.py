from django.urls import path
from . import views


urlpatterns = [
    path("movies/", views.movie_list, name = "movie_list"),
    path("me/", views.me, name = "me"),
    path("register/", views.register, name="register"),
    path("login/", views.login_view,name = "login"),
    path("logout/", views.logout_view, name = "logout"),

    path("movies/<int:movie_id>/comments/", views.comments, name="comments"),
    path("movies/<int:movie_id>/watchlist/", views.toggle_watchlist, name = "watchlist"),
    path("video/<int:movie_id>/<str:kind>/", views.stream_video, name="stream_video"),
]


