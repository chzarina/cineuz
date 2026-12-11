
from django.contrib import admin
from django.urls import path,include
from django.conf.urls.static import static
from django.conf import settings
from movies import views

urlpatterns = [
    path('admin/', admin.site.urls),
    path("api/", include("movies.urls")),
    path("", views.index),

]


urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
