from django.db import models
from django.contrib.auth.models import User
from django.core.validators import FileExtensionValidator, MaxValueValidator,MinValueValidator
from django.db.models.signals import post_delete
from django.dispatch import receiver

GENRES = ['Fantastika', 'Triller','Drama','Komediya','Sarguzasht']
MOODS = ['Adrenalin','Ilhomlantiruvchi','Sirli','Yengil']


class Movie(models.Model):
    title = models.CharField("Nomi", max_length=200)
    year = models.PositiveSmallIntegerField("Yil",default=2026)
    duration = models.CharField("Davomiyligi", max_length=20,default='2s 00m')
    genre = models.CharField("Janr", max_length=30, choices=[(g, g) for g in GENRES ])
    mood = models.CharField("Kayfiyat", max_length=30, choices=[(m, m) for m in MOODS ])
    rating = models.FloatField("Reyting(1-10)", default=8.0,validators=[MinValueValidator(1),MaxValueValidator(10)],)
    is_featured = models.BooleanField("Bosh sahifada ko'rsatilsinmi", default=False)
    hook = models.CharField("Qisqa jumla", max_length=200, blank=True)
    description = models.TextField("Mazmuni")
    facts = models.TextField("Qiziqarli faktlar(har biri yangi qatordan)",blank=True)
    poster = models.FileField("Poster rasm", upload_to="posters/", blank=True, validators=[FileExtensionValidator(["jpg","jpeg","png","webp"])],)
    trailer = models.FileField("Trailer (mp4)",upload_to="trailers/", blank=True, validators=[FileExtensionValidator(["mp4"])],)
    video = models.FileField("To'liq film (mp4)", upload_to="movies/", validators=[FileExtensionValidator(["mp4"])],)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.title

class Comment(models.Model):
    movie = models.ForeignKey(Movie, on_delete=models.CASCADE, related_name='comments')
    user = models.ForeignKey(User, on_delete=models.CASCADE)
    rating  = models.PositiveSmallIntegerField(validators=[MinValueValidator(1), MaxValueValidator(5)])
    text = models.TextField()
    spoiler = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.user.username} : {self.movie.title}"


class Watchlist(models.Model):
    user = models.ForeignKey(User, on_delete= models.CASCADE)
    movie = models.ForeignKey(Movie, on_delete= models.CASCADE)

    class Meta:
       constraints = [
           models.UniqueConstraint(fields=["user","movie"], name="unique_user_movie_watchlist")
       ]

    def __str__(self):
        return f"{self.user.username} -> {self.movie.title}"

@receiver(post_delete, sender=Movie)
def delete_movie_files(sender, instance,  **kwargs):
    for  file in (instance.poster, instance.trailer, instance.video):
        if file:
            file.delete(save = False)                


