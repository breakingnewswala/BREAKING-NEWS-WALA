# Keep Firestore models and Kotlinx Serialization DTOs intact for release builds
-keep @androidx.annotation.Keep class * { *; }
-keepclassmembers class com.breakingnewswala.data.model.** { *; }
-keepclassmembers class com.breakingnewswala.ai.** { *; }
-keep class com.breakingnewswala.HomeRoute { *; }
-keep class com.breakingnewswala.SearchRoute { *; }
-keep class com.breakingnewswala.EpaperRoute { *; }
-keep class com.breakingnewswala.DeskRoute { *; }
-keep class com.breakingnewswala.ProfileRoute { *; }
-keep class com.breakingnewswala.ArticleDetailRoute { *; }
