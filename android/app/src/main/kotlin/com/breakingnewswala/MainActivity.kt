package com.breakingnewswala

import android.graphics.Color as AndroidColor
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.EditNote
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.MenuBook
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.Search
import androidx.compose.material3.DrawerValue
import androidx.compose.material3.ModalNavigationDrawer
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarDuration
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.SnackbarResult
import androidx.compose.material3.rememberDrawerState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import androidx.navigation.NavDestination
import androidx.navigation.NavDestination.Companion.hasRoute
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.NavHostController
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import androidx.navigation.toRoute
import com.breakingnewswala.ai.BnwAiService
import com.breakingnewswala.auth.GoogleAuthManager
import com.breakingnewswala.data.SeedNewsData
import com.breakingnewswala.data.WeatherService
import com.breakingnewswala.data.WeatherSnapshot
import com.breakingnewswala.data.model.UserRole
import com.breakingnewswala.data.repository.NewsRepository
import com.breakingnewswala.firebase.configureAppCheck
import com.breakingnewswala.ui.components.AppDrawerContent
import com.breakingnewswala.ui.components.BnwBottomNavBar
import com.breakingnewswala.ui.components.BnwBottomTabSpec
import com.breakingnewswala.ui.components.BrandHeader
import com.breakingnewswala.ui.components.NotificationsBottomSheet
import com.breakingnewswala.ui.screens.ArticleDetailScreen
import com.breakingnewswala.ui.screens.AuthScreen
import com.breakingnewswala.ui.screens.ContactAndPolicyScreen
import com.breakingnewswala.ui.screens.DeskScreen
import com.breakingnewswala.ui.screens.EpaperScreen
import com.breakingnewswala.ui.screens.HomeScreen
import com.breakingnewswala.ui.screens.ProfileScreen
import com.breakingnewswala.ui.screens.SearchScreen
import com.breakingnewswala.ui.theme.BreakingNewsWalaTheme
import com.breakingnewswala.ui.theme.NavTabDeskColor
import com.breakingnewswala.ui.theme.NavTabEpaperColor
import com.breakingnewswala.ui.theme.NavTabHomeColor
import com.breakingnewswala.ui.theme.NavTabProfileColor
import com.breakingnewswala.ui.theme.NavTabSearchColor
import com.breakingnewswala.viewmodel.ArticleDetailViewModel
import com.breakingnewswala.viewmodel.DeskViewModel
import com.breakingnewswala.viewmodel.HomeFeedData
import com.breakingnewswala.viewmodel.MainViewModel
import com.breakingnewswala.viewmodel.UiState
import com.google.firebase.auth.FirebaseUser
import kotlinx.coroutines.launch
import kotlinx.serialization.Serializable

@Serializable data object HomeRoute
@Serializable data object SearchRoute
@Serializable data object EpaperRoute
@Serializable data object DeskRoute
@Serializable data object ProfileRoute
@Serializable data class ArticleDetailRoute(val articleId: String)
@Serializable data class ContactPolicyRoute(val section: String = "contact")

private const val MASTER_ADMIN_EMAIL = "breakingnewswala.com@gmail.com"

private fun NavHostController.navigateToTopTab(route: Any) {
    navigate(route) {
        popUpTo(graph.findStartDestination().id) {
            saveState = true
        }
        launchSingleTop = true
        restoreState = true
    }
}

private fun selectedIndexFor(destination: NavDestination?): Int = when {
    destination?.hasRoute<HomeRoute>() == true -> 0
    destination?.hasRoute<SearchRoute>() == true -> 1
    destination?.hasRoute<EpaperRoute>() == true -> 2
    destination?.hasRoute<DeskRoute>() == true -> 3
    destination?.hasRoute<ProfileRoute>() == true -> 4
    else -> 0
}

private fun buildBottomTabs(deskBadgeCount: Int = 0): List<BnwBottomTabSpec> = listOf(
    BnwBottomTabSpec(HomeRoute, R.string.tab_home, Icons.Default.Home, NavTabHomeColor, "nav_tab_home"),
    BnwBottomTabSpec(SearchRoute, R.string.tab_search, Icons.Default.Search, NavTabSearchColor, "nav_tab_search"),
    BnwBottomTabSpec(EpaperRoute, R.string.tab_epaper, Icons.Default.MenuBook, NavTabEpaperColor, "nav_tab_epaper"),
    BnwBottomTabSpec(DeskRoute, R.string.tab_desk, Icons.Default.EditNote, NavTabDeskColor, "nav_tab_desk", badgeCount = deskBadgeCount),
    BnwBottomTabSpec(ProfileRoute, R.string.tab_profile, Icons.Default.Person, NavTabProfileColor, "nav_tab_profile")
)

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge(
            statusBarStyle = SystemBarStyle.dark(AndroidColor.TRANSPARENT)
        )

        // STEP 1: Configure App Check with launch intent BEFORE setContent or ViewModels
        configureAppCheck(this, intent)

        val authManager = GoogleAuthManager(applicationContext)

        setContent {
            BreakingNewsWalaTheme {
                val authFlow = remember(authManager) { authManager.authStateFlow() }
                val initialUser = remember(authManager) { authManager.currentUser }
                val currentUser by authFlow.collectAsStateWithLifecycle(initialValue = initialUser)

                val user = currentUser
                if (user == null) {
                    // Open public Home feed directly with bundled headlines (zero Firestore queries until signed in)
                    GuestMainApp(authManager = authManager)
                } else {
                    // Key authenticated subtree by uid so account switches cleanly reset ViewModels & listeners
                    key(user.uid) {
                        MainAuthenticatedApp(
                            currentUser = user,
                            authManager = authManager
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun GuestMainApp(
    authManager: GoogleAuthManager
) {
    val navController = rememberNavController()
    val backStackEntry by navController.currentBackStackEntryAsState()
    val currentDestination = backStackEntry?.destination
    val isDetailRoute = currentDestination?.hasRoute<ArticleDetailRoute>() == true ||
        currentDestination?.hasRoute<ContactPolicyRoute>() == true

    val drawerState = rememberDrawerState(initialValue = DrawerValue.Closed)
    val snackbarHostState = remember { SnackbarHostState() }
    val scope = rememberCoroutineScope()

    var selectedCategory by remember { mutableStateOf("सभी") }
    var selectedDistrict by remember { mutableStateOf("सभी जिले") }
    var searchQuery by remember { mutableStateOf("") }
    var fontScale by remember { mutableFloatStateOf(1.0f) }

    var weather by remember { mutableStateOf(WeatherSnapshot("भोपाल", null, "मौसम अपडेट")) }
    var showNotificationsSheet by remember { mutableStateOf(false) }
    var notificationsRead by remember { mutableStateOf(false) }

    LaunchedEffect(selectedDistrict) {
        weather = WeatherService.fetchWeather(selectedDistrict)
    }

    val allArticles = remember { SeedNewsData.curatedArticles }
    val epaperEditions = remember { SeedNewsData.epaperEditions }

    val feedState = remember(allArticles, selectedCategory, selectedDistrict) {
        val filtered = allArticles.filter { article ->
            val catMatch = when (selectedCategory) {
                "सभी" -> true
                "ब्रेकिंग" -> article.breaking || article.live
                else -> article.category == selectedCategory
            }
            val distMatch = selectedDistrict == "सभी जिले" || article.district == selectedDistrict
            catMatch && distMatch
        }
        val breaking = allArticles.filter { it.breaking || it.live }.ifEmpty { allArticles.take(3) }
        UiState.Success(
            HomeFeedData(
                allArticles = allArticles,
                filteredArticles = filtered,
                breakingHeadlines = breaking,
                selectedCategory = selectedCategory,
                selectedDistrict = selectedDistrict
            )
        )
    }

    val breakingArticles = feedState.data.breakingHeadlines
    val unreadNotificationsCount = if (notificationsRead) 0 else breakingArticles.size

    val searchState = remember(allArticles, searchQuery, selectedDistrict) {
        val q = searchQuery.trim().lowercase()
        val filtered = allArticles.filter { article ->
            val distOk = selectedDistrict == "सभी जिले" || article.district == selectedDistrict
            val queryOk = q.isEmpty() ||
                article.title.lowercase().contains(q) ||
                article.summary.lowercase().contains(q) ||
                article.district.lowercase().contains(q) ||
                article.category.lowercase().contains(q) ||
                article.state.lowercase().contains(q)
            distOk && queryOk
        }
        UiState.Success(filtered)
    }

    val promptSignIn: (String) -> Unit = { message ->
        scope.launch {
            val result = snackbarHostState.showSnackbar(
                message = message,
                actionLabel = "साइन इन",
                duration = SnackbarDuration.Short
            )
            if (result == SnackbarResult.ActionPerformed) {
                navController.navigateToTopTab(ProfileRoute)
            }
        }
    }

    val tabs = remember { buildBottomTabs(deskBadgeCount = 0) }
    val selectedTabIndex = selectedIndexFor(currentDestination)

    ModalNavigationDrawer(
        drawerState = drawerState,
        gesturesEnabled = !isDetailRoute,
        drawerContent = {
            AppDrawerContent(
                userName = "अतिथि पाठक",
                userRole = UserRole.READER,
                userCoins = 0,
                isSignedIn = false,
                weather = weather,
                onClose = { scope.launch { drawerState.close() } },
                onNavigateHome = { navController.navigateToTopTab(HomeRoute) },
                onNavigateSearch = { navController.navigateToTopTab(SearchRoute) },
                onNavigateEpaper = { navController.navigateToTopTab(EpaperRoute) },
                onNavigateDesk = { navController.navigateToTopTab(DeskRoute) },
                onNavigateProfile = { navController.navigateToTopTab(ProfileRoute) },
                onNavigateContactPolicy = { section ->
                    navController.navigate(ContactPolicyRoute(section))
                },
                onSelectCategory = { cat ->
                    selectedCategory = cat
                    navController.navigateToTopTab(HomeRoute)
                },
                onSelectDistrict = { dist ->
                    selectedDistrict = dist
                    navController.navigateToTopTab(HomeRoute)
                },
                onSignOutOrSignIn = { navController.navigateToTopTab(ProfileRoute) }
            )
        }
    ) {
        Scaffold(
            snackbarHost = { SnackbarHost(hostState = snackbarHostState) },
            topBar = {
                if (!isDetailRoute) {
                    BrandHeader(
                        weather = weather,
                        unreadNotificationsCount = unreadNotificationsCount,
                        onMenuClick = { scope.launch { drawerState.open() } },
                        onNotificationClick = { showNotificationsSheet = true },
                        onLogoClick = { navController.navigateToTopTab(HomeRoute) }
                    )
                }
            },
            bottomBar = {
                if (!isDetailRoute) {
                    BnwBottomNavBar(
                        tabs = tabs,
                        selectedIndex = selectedTabIndex,
                        onSelectTab = { tab -> navController.navigateToTopTab(tab.route) }
                    )
                }
            }
        ) { innerPadding ->
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(innerPadding)
            ) {
                NavHost(
                    navController = navController,
                    startDestination = HomeRoute
                ) {
                    composable<HomeRoute> {
                        HomeScreen(
                            feedState = feedState,
                            bookmarkedIds = emptySet(),
                            onSelectCategory = { selectedCategory = it },
                            onSelectDistrict = { selectedDistrict = it },
                            onArticleClick = { id ->
                                navController.navigate(ArticleDetailRoute(id))
                            },
                            onToggleBookmark = { _, _ ->
                                promptSignIn("बुकमार्क सेव करने के लिए Google से साइन इन करें।")
                            },
                            onOpenEpaper = { navController.navigateToTopTab(EpaperRoute) }
                        )
                    }

                    composable<SearchRoute> {
                        SearchScreen(
                            query = searchQuery,
                            searchState = searchState,
                            bookmarkedIds = emptySet(),
                            onQueryChange = { searchQuery = it },
                            onArticleClick = { id ->
                                navController.navigate(ArticleDetailRoute(id))
                            },
                            onToggleBookmark = { _, _ ->
                                promptSignIn("बुकमार्क सेव करने के लिए Google से साइन इन करें।")
                            }
                        )
                    }

                    composable<EpaperRoute> {
                        EpaperScreen(editions = epaperEditions)
                    }

                    composable<DeskRoute> {
                        AuthScreen(
                            authManager = authManager,
                            embedded = true,
                            onOpenContactPolicy = { section ->
                                navController.navigate(ContactPolicyRoute(section))
                            }
                        )
                    }

                    composable<ProfileRoute> {
                        AuthScreen(
                            authManager = authManager,
                            embedded = true,
                            onOpenContactPolicy = { section ->
                                navController.navigate(ContactPolicyRoute(section))
                            }
                        )
                    }

                    composable<ContactPolicyRoute> { entry ->
                        val route = entry.toRoute<ContactPolicyRoute>()
                        ContactAndPolicyScreen(
                            initialSection = route.section,
                            onBack = { navController.popBackStack() }
                        )
                    }

                    composable<ArticleDetailRoute> { entry ->
                        val route = entry.toRoute<ArticleDetailRoute>()
                        val article = allArticles.firstOrNull { it.id == route.articleId }

                        ArticleDetailScreen(
                            article = article,
                            isBookmarked = false,
                            fontScale = fontScale,
                            aiSummaryState = null,
                            onBack = { navController.popBackStack() },
                            onToggleBookmark = {
                                promptSignIn("बुकमार्क सेव करने के लिए Google से साइन इन करें।")
                            },
                            onIncreaseFont = { fontScale = (fontScale + 0.1f).coerceAtMost(1.5f) },
                            onDecreaseFont = { fontScale = (fontScale - 0.1f).coerceAtLeast(0.8f) },
                            onGenerateAiSummary = {
                                promptSignIn("AI सारांश देखने के लिए कृपया साइन इन करें।")
                            },
                            onTrackView = { /* No unauthenticated Firestore writes */ },
                            onOpenContactPolicy = { section ->
                                navController.navigate(ContactPolicyRoute(section))
                            }
                        )
                    }
                }
            }
        }
    }

    if (showNotificationsSheet) {
        NotificationsBottomSheet(
            breakingArticles = breakingArticles,
            weather = weather,
            onDismiss = { showNotificationsSheet = false },
            onMarkAllRead = {
                notificationsRead = true
                showNotificationsSheet = false
            },
            onArticleClick = { id ->
                navController.navigate(ArticleDetailRoute(id))
            }
        )
    }
}

@Composable
private fun MainAuthenticatedApp(
    currentUser: FirebaseUser,
    authManager: GoogleAuthManager
) {
    val context = LocalContext.current
    val app = context.applicationContext as BnwApplication

    val repository = remember(app.firestoreDatabaseId) {
        NewsRepository(app.firestore)
    }
    val aiService = remember { BnwAiService() }
    val isMasterAdmin = remember(currentUser.email, currentUser.isEmailVerified) {
        currentUser.email.equals(MASTER_ADMIN_EMAIL, ignoreCase = true) && currentUser.isEmailVerified
    }

    val mainViewModel: MainViewModel = viewModel(
        key = "main_${currentUser.uid}",
        factory = viewModelFactory {
            initializer {
                MainViewModel(
                    uid = currentUser.uid,
                    currentUser = currentUser,
                    repository = repository
                )
            }
        }
    )

    val deskViewModel: DeskViewModel = viewModel(
        key = "desk_${currentUser.uid}",
        factory = viewModelFactory {
            initializer {
                DeskViewModel(
                    uid = currentUser.uid,
                    isMasterAdmin = isMasterAdmin,
                    repository = repository,
                    aiService = aiService
                )
            }
        }
    )

    val detailViewModel: ArticleDetailViewModel = viewModel(
        key = "detail_${currentUser.uid}",
        factory = viewModelFactory {
            initializer {
                ArticleDetailViewModel(
                    repository = repository,
                    aiService = aiService
                )
            }
        }
    )

    val navController = rememberNavController()
    val backStackEntry by navController.currentBackStackEntryAsState()
    val currentDestination = backStackEntry?.destination
    val isDetailRoute = currentDestination?.hasRoute<ArticleDetailRoute>() == true ||
        currentDestination?.hasRoute<ContactPolicyRoute>() == true

    val drawerState = rememberDrawerState(initialValue = DrawerValue.Closed)
    val snackbarHostState = remember { SnackbarHostState() }
    val scope = rememberCoroutineScope()

    val userProfileState by mainViewModel.userProfileState.collectAsStateWithLifecycle()
    val feedState by mainViewModel.feedState.collectAsStateWithLifecycle()
    val searchQuery by mainViewModel.searchQuery.collectAsStateWithLifecycle()
    val searchState by mainViewModel.searchResultsState.collectAsStateWithLifecycle()
    val bookmarksState by mainViewModel.bookmarksState.collectAsStateWithLifecycle()
    val statusMessage by mainViewModel.statusMessage.collectAsStateWithLifecycle()

    val myArticlesState by deskViewModel.myArticlesState.collectAsStateWithLifecycle()
    val pendingArticlesState by deskViewModel.pendingArticlesState.collectAsStateWithLifecycle()
    val allUsersState by deskViewModel.allUsersState.collectAsStateWithLifecycle()
    val aiDraftState by deskViewModel.aiDraftState.collectAsStateWithLifecycle()
    val factCheckState by deskViewModel.factCheckState.collectAsStateWithLifecycle()
    val isSubmitting by deskViewModel.isSubmitting.collectAsStateWithLifecycle()
    val deskMessage by deskViewModel.deskMessage.collectAsStateWithLifecycle()

    val profile = (userProfileState as? UiState.Success)?.data
    val feedData = (feedState as? UiState.Success)?.data
    val effectiveRole = when {
        isMasterAdmin -> UserRole.ADMIN
        profile != null -> profile.userRole
        else -> UserRole.READER
    }

    val activeDistrict = feedData?.selectedDistrict?.takeIf { it != "सभी जिले" }
        ?: profile?.district?.takeIf { it.isNotBlank() && it != "सभी जिले" }
        ?: "भोपाल"

    var weather by remember { mutableStateOf(WeatherSnapshot(activeDistrict, null, "मौसम अपडेट")) }
    var showNotificationsSheet by remember { mutableStateOf(false) }
    var notificationsRead by remember { mutableStateOf(false) }

    LaunchedEffect(activeDistrict) {
        weather = WeatherService.fetchWeather(activeDistrict)
    }

    LaunchedEffect(statusMessage) {
        val msg = statusMessage
        if (!msg.isNullOrBlank()) {
            snackbarHostState.showSnackbar(msg)
            mainViewModel.clearStatusMessage()
        }
    }

    LaunchedEffect(deskMessage) {
        val msg = deskMessage
        if (!msg.isNullOrBlank()) {
            snackbarHostState.showSnackbar(msg)
            deskViewModel.clearDeskMessage()
        }
    }

    val bookmarkedArticleIds = remember(bookmarksState) {
        ((bookmarksState as? UiState.Success)?.data ?: emptyList())
            .map { it.articleId }
            .toSet()
    }

    val breakingArticles = feedData?.breakingHeadlines ?: emptyList()
    val unreadNotificationsCount = if (notificationsRead) 0 else breakingArticles.size

    val pendingBadgeCount = if (effectiveRole == UserRole.ADMIN) {
        ((pendingArticlesState as? UiState.Success)?.data ?: emptyList()).size
    } else {
        0
    }

    val tabs = remember(pendingBadgeCount) { buildBottomTabs(deskBadgeCount = pendingBadgeCount) }
    val selectedTabIndex = selectedIndexFor(currentDestination)

    ModalNavigationDrawer(
        drawerState = drawerState,
        gesturesEnabled = !isDetailRoute,
        drawerContent = {
            AppDrawerContent(
                userName = profile?.displayName?.ifBlank { currentUser.displayName ?: "पाठक" }
                    ?: (currentUser.displayName ?: "पाठक"),
                userRole = effectiveRole,
                userCoins = profile?.coins ?: 0,
                isSignedIn = true,
                weather = weather,
                onClose = { scope.launch { drawerState.close() } },
                onNavigateHome = { navController.navigateToTopTab(HomeRoute) },
                onNavigateSearch = { navController.navigateToTopTab(SearchRoute) },
                onNavigateEpaper = { navController.navigateToTopTab(EpaperRoute) },
                onNavigateDesk = { navController.navigateToTopTab(DeskRoute) },
                onNavigateProfile = { navController.navigateToTopTab(ProfileRoute) },
                onNavigateContactPolicy = { section ->
                    navController.navigate(ContactPolicyRoute(section))
                },
                onSelectCategory = { cat ->
                    mainViewModel.selectCategory(cat)
                    navController.navigateToTopTab(HomeRoute)
                },
                onSelectDistrict = { dist ->
                    mainViewModel.selectDistrict(dist)
                    navController.navigateToTopTab(HomeRoute)
                },
                onSignOutOrSignIn = {
                    scope.launch {
                        authManager.signOut()
                    }
                }
            )
        }
    ) {
        Scaffold(
            snackbarHost = { SnackbarHost(hostState = snackbarHostState) },
            topBar = {
                if (!isDetailRoute) {
                    BrandHeader(
                        weather = weather,
                        unreadNotificationsCount = unreadNotificationsCount,
                        onMenuClick = { scope.launch { drawerState.open() } },
                        onNotificationClick = { showNotificationsSheet = true },
                        onLogoClick = { navController.navigateToTopTab(HomeRoute) }
                    )
                }
            },
            bottomBar = {
                if (!isDetailRoute) {
                    BnwBottomNavBar(
                        tabs = tabs,
                        selectedIndex = selectedTabIndex,
                        onSelectTab = { tab -> navController.navigateToTopTab(tab.route) }
                    )
                }
            }
        ) { innerPadding ->
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(innerPadding)
            ) {
                NavHost(
                    navController = navController,
                    startDestination = HomeRoute
                ) {
                    composable<HomeRoute> {
                        HomeScreen(
                            feedState = feedState,
                            bookmarkedIds = bookmarkedArticleIds,
                            onSelectCategory = mainViewModel::selectCategory,
                            onSelectDistrict = mainViewModel::selectDistrict,
                            onArticleClick = { id ->
                                detailViewModel.resetSummary()
                                navController.navigate(ArticleDetailRoute(id))
                            },
                            onToggleBookmark = mainViewModel::toggleBookmark,
                            onOpenEpaper = { navController.navigateToTopTab(EpaperRoute) }
                        )
                    }

                    composable<SearchRoute> {
                        SearchScreen(
                            query = searchQuery,
                            searchState = searchState,
                            bookmarkedIds = bookmarkedArticleIds,
                            onQueryChange = mainViewModel::updateSearchQuery,
                            onArticleClick = { id ->
                                detailViewModel.resetSummary()
                                navController.navigate(ArticleDetailRoute(id))
                            },
                            onToggleBookmark = mainViewModel::toggleBookmark
                        )
                    }

                    composable<EpaperRoute> {
                        val epaperUiState by mainViewModel.epaperEditionsState.collectAsStateWithLifecycle()
                        val editions = (epaperUiState as? UiState.Success)?.data ?: mainViewModel.epaperEditions
                        EpaperScreen(editions = editions)
                    }

                    composable<DeskRoute> {
                        DeskScreen(
                            userProfile = profile,
                            isMasterAdmin = isMasterAdmin,
                            publishedArticles = feedData?.allArticles ?: emptyList(),
                            myArticlesState = myArticlesState,
                            pendingArticlesState = pendingArticlesState,
                            allUsersState = allUsersState,
                            aiDraftState = aiDraftState,
                            factCheckState = factCheckState,
                            isSubmitting = isSubmitting,
                            onGenerateDraft = deskViewModel::generateReporterDraft,
                            onApplyDraft = deskViewModel::clearAiDraft,
                            onSubmitArticle = { title, summary, content, category, district, pub, brk, lv, onDone ->
                                val effectiveProfile = profile ?: return@DeskScreen
                                deskViewModel.submitNewsReport(
                                    title = title,
                                    summary = summary,
                                    content = content,
                                    category = category,
                                    district = district,
                                    profile = effectiveProfile,
                                    publishImmediately = pub,
                                    breaking = brk,
                                    live = lv,
                                    onSuccess = onDone
                                )
                            },
                            onRunFactCheck = deskViewModel::runAiFactCheck,
                            onModerateArticle = deskViewModel::moderateArticle,
                            onAssignRole = deskViewModel::assignUserRole,
                            onOpenEpaper = { navController.navigateToTopTab(EpaperRoute) }
                        )
                    }

                    composable<ProfileRoute> {
                        ProfileScreen(
                            userProfileState = userProfileState,
                            isMasterAdmin = isMasterAdmin,
                            bookmarksState = bookmarksState,
                            onUpdateDistrict = mainViewModel::updatePreferredDistrict,
                            onBookmarkClick = { id ->
                                detailViewModel.resetSummary()
                                navController.navigate(ArticleDetailRoute(id))
                            },
                            onSignOut = {
                                scope.launch {
                                    authManager.signOut()
                                }
                            },
                            onOpenContactPolicy = { section ->
                                navController.navigate(ContactPolicyRoute(section))
                            }
                        )
                    }

                    composable<ContactPolicyRoute> { entry ->
                        val route = entry.toRoute<ContactPolicyRoute>()
                        ContactAndPolicyScreen(
                            initialSection = route.section,
                            onBack = { navController.popBackStack() }
                        )
                    }

                    composable<ArticleDetailRoute> { entry ->
                        val route = entry.toRoute<ArticleDetailRoute>()
                        val article = mainViewModel.findArticleById(route.articleId)
                        val fontScale by detailViewModel.fontScale.collectAsStateWithLifecycle()
                        val aiSummaryState by detailViewModel.aiSummaryState.collectAsStateWithLifecycle()

                        ArticleDetailScreen(
                            article = article,
                            isBookmarked = article != null && bookmarkedArticleIds.contains(article.id),
                            fontScale = fontScale,
                            aiSummaryState = aiSummaryState,
                            onBack = { navController.popBackStack() },
                            onToggleBookmark = {
                                if (article != null) {
                                    mainViewModel.toggleBookmark(
                                        article,
                                        bookmarkedArticleIds.contains(article.id)
                                    )
                                }
                            },
                            onIncreaseFont = detailViewModel::increaseFont,
                            onDecreaseFont = detailViewModel::decreaseFont,
                            onGenerateAiSummary = {
                                if (article != null) {
                                    detailViewModel.generateSummary(article)
                                }
                            },
                            onTrackView = detailViewModel::trackViewIfNeeded,
                            onOpenContactPolicy = { section ->
                                navController.navigate(ContactPolicyRoute(section))
                            }
                        )
                    }
                }
            }
        }
    }

    if (showNotificationsSheet) {
        NotificationsBottomSheet(
            breakingArticles = breakingArticles,
            weather = weather,
            onDismiss = { showNotificationsSheet = false },
            onMarkAllRead = {
                notificationsRead = true
                showNotificationsSheet = false
            },
            onArticleClick = { id ->
                detailViewModel.resetSummary()
                navController.navigate(ArticleDetailRoute(id))
            }
        )
    }
}
