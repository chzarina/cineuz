from django.contrib import admin
from .models import Comment,Movie,Watchlist


admin.site.register(Movie)
admin.site.register(Comment)
admin.site.register(Watchlist)