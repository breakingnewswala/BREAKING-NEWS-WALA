package com.breakingnewswala.ui.components

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Login
import androidx.compose.material.icons.automirrored.filled.Logout
import androidx.compose.material.icons.filled.AdminPanelSettings
import androidx.compose.material.icons.filled.Call
import androidx.compose.material.icons.filled.Campaign
import androidx.compose.material.icons.filled.Category
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.DoneAll
import androidx.compose.material.icons.filled.EditNote
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.LocationOn
import androidx.compose.material.icons.filled.MenuBook
import androidx.compose.material.icons.filled.NotificationsActive
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.PrivacyTip
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Shield
import androidx.compose.material.icons.filled.Stars
import androidx.compose.material.icons.filled.WbSunny
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.ModalDrawerSheet
import androidx.compose.material3.NavigationDrawerItem
import androidx.compose.material3.NavigationDrawerItemDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Tab
import androidx.compose.material3.TabRow
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.breakingnewswala.R
import com.breakingnewswala.data.WeatherSnapshot
import com.breakingnewswala.data.model.NewsArticle
import com.breakingnewswala.data.model.NewsTaxonomy
import com.breakingnewswala.data.model.UserRole
import com.breakingnewswala.ui.theme.BrandBlue
import com.breakingnewswala.ui.theme.BrandEmerald
import com.breakingnewswala.ui.theme.BrandRed
import com.breakingnewswala.ui.theme.BrandYellow
import com.breakingnewswala.ui.theme.HeaderUtilityBg
import com.breakingnewswala.ui.theme.NavTabHomeColor
import com.breakingnewswala.ui.theme.NavTabProfileColor
import com.breakingnewswala.ui.theme.NavTabSearchColor

@Composable
fun AppDrawerContent(
    userName: String,
    userRole: UserRole,
    userCoins: Int,
    isSignedIn: Boolean,
    weather: WeatherSnapshot,
    onClose: () -> Unit,
    onNavigateHome: () -> Unit,
    onNavigateSearch: () -> Unit,
    onNavigateEpaper: () -> Unit,
    onNavigateDesk: () -> Unit,
    onNavigateProfile: () -> Unit,
    onNavigateContactPolicy: (String) -> Unit = {},
    onSelectCategory: (String) -> Unit,
    onSelectDistrict: (String) -> Unit,
    onSignOutOrSignIn: () -> Unit,
    modifier: Modifier = Modifier
) {
    var selectedSection by remember { mutableIntStateOf(0) }
    val drawerTabs = listOf("मेन्यू", "श्रेणियाँ", "जिले")

    ModalDrawerSheet(
        modifier = modifier
            .fillMaxHeight()
            .width(310.dp)
            .testTag("app_navigation_drawer"),
        drawerContainerColor = MaterialTheme.colorScheme.surface
    ) {
        // Dark Brand Header matching Web NavDrawer
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .background(HeaderUtilityBg)
                .statusBarsPadding()
                .padding(horizontal = 16.dp, vertical = 14.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier.weight(1f)
                ) {
                    Image(
                        painter = painterResource(id = R.drawable.bnw_brand_logo),
                        contentDescription = stringResource(R.string.app_name),
                        contentScale = ContentScale.Fit,
                        modifier = Modifier.height(34.dp)
                    )
                }
                IconButton(
                    onClick = onClose,
                    modifier = Modifier
                        .size(48.dp)
                        .testTag("drawer_close_button")
                ) {
                    Icon(
                        imageVector = Icons.Default.Close,
                        contentDescription = "मेन्यू बंद करें",
                        tint = Color.White
                    )
                }
            }

            Spacer(modifier = Modifier.height(10.dp))

            // Persona & Coins Quick Card
            Surface(
                color = Color.White.copy(alpha = 0.08f),
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier.fillMaxWidth()
            ) {
                Row(
                    modifier = Modifier.padding(12.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = userName,
                            color = Color.White,
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.Bold,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                        Spacer(modifier = Modifier.height(2.dp))
                        Text(
                            text = "${userRole.labelHi} • ${weather.city}${weather.temperatureC?.let { " $it°C" } ?: ""}",
                            color = Color.White.copy(alpha = 0.75f),
                            style = MaterialTheme.typography.labelMedium
                        )
                    }

                    Surface(
                        color = BrandYellow.copy(alpha = 0.2f),
                        shape = RoundedCornerShape(50)
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Icon(
                                imageVector = Icons.Default.Stars,
                                contentDescription = null,
                                tint = BrandYellow,
                                modifier = Modifier.size(14.dp)
                            )
                            Spacer(modifier = Modifier.width(4.dp))
                            Text(
                                text = "$userCoins",
                                color = BrandYellow,
                                style = MaterialTheme.typography.labelLarge,
                                fontWeight = FontWeight.Bold
                            )
                        }
                    }
                }
            }
        }

        // Tri-color accent strip
        Row(modifier = Modifier.fillMaxWidth().height(3.dp)) {
            Box(modifier = Modifier.weight(1f).height(3.dp).background(BrandRed))
            Box(modifier = Modifier.weight(1f).height(3.dp).background(BrandYellow))
            Box(modifier = Modifier.weight(1f).height(3.dp).background(BrandBlue))
        }

        TabRow(selectedTabIndex = selectedSection) {
            drawerTabs.forEachIndexed { idx, label ->
                Tab(
                    selected = selectedSection == idx,
                    onClick = { selectedSection = idx },
                    text = {
                        Text(
                            text = label,
                            style = MaterialTheme.typography.labelLarge
                        )
                    },
                    modifier = Modifier.testTag("drawer_tab_$idx")
                )
            }
        }

        LazyColumn(
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth(),
            contentPadding = PaddingValues(12.dp),
            verticalArrangement = Arrangement.spacedBy(4.dp)
        ) {
            when (selectedSection) {
                0 -> {
                    item {
                        DrawerMenuRow(
                            label = "होम व ताज़ा खबरें",
                            icon = Icons.Default.Home,
                            tint = NavTabHomeColor,
                            onClick = {
                                onClose()
                                onNavigateHome()
                            }
                        )
                    }
                    item {
                        DrawerMenuRow(
                            label = "खोजें (Search News)",
                            icon = Icons.Default.Search,
                            tint = NavTabSearchColor,
                            onClick = {
                                onClose()
                                onNavigateSearch()
                            }
                        )
                    }
                    item {
                        DrawerMenuRow(
                            label = "डिजिटल ई-पेपर",
                            icon = Icons.Default.MenuBook,
                            tint = BrandAmberAccent,
                            onClick = {
                                onClose()
                                onNavigateEpaper()
                            }
                        )
                    }
                    item {
                        DrawerMenuRow(
                            label = if (userRole == UserRole.ADMIN) "एडमिन व न्यूज़ डैशबोर्ड" else "संवाददाता / न्यूज़ डेस्क",
                            icon = if (userRole == UserRole.ADMIN) Icons.Default.AdminPanelSettings else Icons.Default.EditNote,
                            tint = BrandEmerald,
                            onClick = {
                                onClose()
                                onNavigateDesk()
                            }
                        )
                    }
                    item {
                        DrawerMenuRow(
                            label = "मेरी प्रोफ़ाइल व बुकमार्क",
                            icon = Icons.Default.Person,
                            tint = NavTabProfileColor,
                            onClick = {
                                onClose()
                                onNavigateProfile()
                            }
                        )
                    }

                    item {
                        HorizontalDivider(modifier = Modifier.padding(vertical = 8.dp))
                        Text(
                            text = "संपर्क एवं नीतियां (Contact & Policies)",
                            style = MaterialTheme.typography.labelMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 4.dp)
                        )
                    }

                    item {
                        DrawerMenuRow(
                            label = "संपर्क करें (Contact Us)",
                            icon = Icons.Default.Call,
                            tint = BrandBlue,
                            onClick = {
                                onClose()
                                onNavigateContactPolicy("contact")
                            }
                        )
                    }

                    item {
                        DrawerMenuRow(
                            label = "हमारे बारे में (About Us)",
                            icon = Icons.Default.Info,
                            tint = BrandRed,
                            onClick = {
                                onClose()
                                onNavigateContactPolicy("about")
                            }
                        )
                    }

                    item {
                        DrawerMenuRow(
                            label = "संपादकीय व तथ्य-जांच नीति",
                            icon = Icons.Default.Shield,
                            tint = BrandEmerald,
                            onClick = {
                                onClose()
                                onNavigateContactPolicy("editorial")
                            }
                        )
                    }

                    item {
                        DrawerMenuRow(
                            label = "गोपनीयता नीति (Privacy Policy)",
                            icon = Icons.Default.PrivacyTip,
                            tint = NavTabProfileColor,
                            onClick = {
                                onClose()
                                onNavigateContactPolicy("privacy")
                            }
                        )
                    }

                    item {
                        HorizontalDivider(modifier = Modifier.padding(vertical = 8.dp))
                        Text(
                            text = "खाता प्रबंधन",
                            style = MaterialTheme.typography.labelMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 4.dp)
                        )
                    }

                    item {
                        DrawerMenuRow(
                            label = if (isSignedIn) "साइन आउट करें" else "साइन इन करें (Email / Google)",
                            icon = if (isSignedIn) Icons.AutoMirrored.Filled.Logout else Icons.AutoMirrored.Filled.Login,
                            tint = if (isSignedIn) BrandRed else BrandBlue,
                            onClick = {
                                onClose()
                                onSignOutOrSignIn()
                            }
                        )
                    }
                }

                1 -> {
                    items(NewsTaxonomy.categories, key = { it }) { category ->
                        DrawerMenuRow(
                            label = category,
                            icon = Icons.Default.Category,
                            tint = BrandRed,
                            onClick = {
                                onClose()
                                onSelectCategory(category)
                            }
                        )
                    }
                }

                else -> {
                    items(NewsTaxonomy.districts, key = { it }) { district ->
                        DrawerMenuRow(
                            label = district,
                            icon = Icons.Default.LocationOn,
                            tint = BrandBlue,
                            onClick = {
                                onClose()
                                onSelectDistrict(district)
                            }
                        )
                    }
                }
            }
        }

        // Footer contact & version note (Play Console News Policy compliance)
        Surface(
            color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.7f),
            modifier = Modifier
                .fillMaxWidth()
                .navigationBarsPadding()
                .clickable {
                    onClose()
                    onNavigateContactPolicy("contact")
                }
        ) {
            Column(modifier = Modifier.padding(horizontal = 16.dp, vertical = 10.dp)) {
                Text(
                    text = "ब्रेकिंग न्यूज़ वाला • मध्य प्रदेश व राष्ट्रीय नेटवर्क",
                    style = MaterialTheme.typography.labelMedium,
                    fontWeight = FontWeight.Bold,
                    color = MaterialTheme.colorScheme.onSurface
                )
                Spacer(modifier = Modifier.height(2.dp))
                Text(
                    text = "editor@breakingnewswala.com • 96698-02408",
                    style = MaterialTheme.typography.labelSmall,
                    color = BrandBlue
                )
            }
        }
    }
}

private val BrandAmberAccent = Color(0xFFD97706)

@Composable
private fun DrawerMenuRow(
    label: String,
    icon: ImageVector,
    tint: Color,
    onClick: () -> Unit
) {
    NavigationDrawerItem(
        label = {
            Text(
                text = label,
                style = MaterialTheme.typography.bodyMedium,
                fontWeight = FontWeight.SemiBold
            )
        },
        selected = false,
        onClick = onClick,
        icon = {
            Icon(
                imageVector = icon,
                contentDescription = null,
                tint = tint,
                modifier = Modifier.size(20.dp)
            )
        },
        colors = NavigationDrawerItemDefaults.colors(
            unselectedContainerColor = Color.Transparent
        )
    )
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun NotificationsBottomSheet(
    breakingArticles: List<NewsArticle>,
    weather: WeatherSnapshot,
    onDismiss: () -> Unit,
    onMarkAllRead: () -> Unit,
    onArticleClick: (String) -> Unit
) {
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        containerColor = MaterialTheme.colorScheme.surface
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .navigationBarsPadding()
                .padding(horizontal = 16.dp, vertical = 8.dp)
                .testTag("notifications_sheet")
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(
                        imageVector = Icons.Default.NotificationsActive,
                        contentDescription = null,
                        tint = BrandRed,
                        modifier = Modifier.size(22.dp)
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(
                        text = stringResource(R.string.notifications_title),
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.Bold
                    )
                }

                TextButton(
                    onClick = onMarkAllRead,
                    modifier = Modifier.testTag("notifications_mark_read_button")
                ) {
                    Icon(
                        imageVector = Icons.Default.DoneAll,
                        contentDescription = null,
                        modifier = Modifier.size(16.dp)
                    )
                    Spacer(modifier = Modifier.width(4.dp))
                    Text("पढ़ा गया")
                }
            }

            HorizontalDivider(modifier = Modifier.padding(vertical = 8.dp))

            // Weather Live Alert Card
            Surface(
                color = BrandBlue.copy(alpha = 0.08f),
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier.fillMaxWidth()
            ) {
                Row(
                    modifier = Modifier.padding(12.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Box(
                        modifier = Modifier
                            .size(36.dp)
                            .clip(CircleShape)
                            .background(BrandBlue.copy(alpha = 0.15f)),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = Icons.Default.WbSunny,
                            contentDescription = null,
                            tint = BrandBlue,
                            modifier = Modifier.size(20.dp)
                        )
                    }
                    Spacer(modifier = Modifier.width(10.dp))
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "मौसम अपडेट • ${weather.city}",
                            style = MaterialTheme.typography.labelLarge,
                            color = BrandBlue,
                            fontWeight = FontWeight.Bold
                        )
                        Text(
                            text = if (weather.temperatureC != null) {
                                "वर्तमान तापमान ${weather.temperatureC}°C (${weather.conditionHi})। यात्रा व कृषि कार्य से पहले ताज़ा मौसम जांचें।"
                            } else {
                                "मध्य प्रदेश और राष्ट्रीय जिलों के मौसम व आपात अलर्ट यहाँ लाइव दिखाई देते हैं।"
                            },
                            style = MaterialTheme.typography.bodyMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }
            }

            Spacer(modifier = Modifier.height(10.dp))

            LazyColumn(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(300.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                items(breakingArticles.take(8), key = { it.id }) { article ->
                    Surface(
                        shape = RoundedCornerShape(14.dp),
                        color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.65f),
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable {
                                onDismiss()
                                onArticleClick(article.id)
                            }
                    ) {
                        Row(
                            modifier = Modifier.padding(12.dp),
                            verticalAlignment = Alignment.Top
                        ) {
                            Icon(
                                imageVector = Icons.Default.Campaign,
                                contentDescription = null,
                                tint = BrandRed,
                                modifier = Modifier
                                    .padding(top = 2.dp)
                                    .size(18.dp)
                            )
                            Spacer(modifier = Modifier.width(10.dp))
                            Column(modifier = Modifier.weight(1f)) {
                                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                    Text(
                                        text = if (article.breaking) "ब्रेकिंग न्यूज़" else article.category,
                                        style = MaterialTheme.typography.labelMedium,
                                        color = BrandRed,
                                        fontWeight = FontWeight.Bold
                                    )
                                    Text(
                                        text = "• ${article.district}",
                                        style = MaterialTheme.typography.labelMedium,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant
                                    )
                                }
                                Spacer(modifier = Modifier.height(2.dp))
                                Text(
                                    text = article.title,
                                    style = MaterialTheme.typography.bodyMedium,
                                    fontWeight = FontWeight.SemiBold,
                                    maxLines = 2,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}
