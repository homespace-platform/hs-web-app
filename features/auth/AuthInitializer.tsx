"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import keycloak from "@/lib/keycloak";
import { initKeycloakSession, readKeycloakSession } from "@/features/auth/authSession";
import { isProtectedRoute } from "@/features/auth/protectedRoutes";
import { useAppDispatch } from "@/store/hooks";
import { PERMISSIONS_STALE_EVENT, createThrottle } from "@/lib/permissions";
import { sessionCleared, sessionInitialized } from "@/features/auth/authSlice";
import { PROFILE_GATE_STALE_EVENT, clearProfileBannerDismissed } from "@/lib/profile-gate";
import { fetchCurrentUser, fetchMyPermissions, fetchOnboardingStatus, userCleared } from "@/features/user/userSlice";
import { fetchFavoriteIds, favoritesCleared } from "@/features/favorite/favoriteSlice";
import { fetchHistoryIds, historyCleared } from "@/features/history/historySlice";

export default function AuthInitializer({ children }: { children: React.ReactNode }) {
  const dispatch = useAppDispatch();
  const router = useRouter();

  useEffect(() => {
    let active = true;

    const clearSession = () => {
      if (!active) return;
      clearProfileBannerDismissed();
      dispatch(sessionCleared());
      dispatch(userCleared());
      dispatch(favoritesCleared());
      dispatch(historyCleared());
      router.replace("/");
    };

    const refreshExpiredToken = () => {
      void keycloak.updateToken(30).catch(clearSession);
    };

    keycloak.onAuthLogout = clearSession;
    keycloak.onAuthRefreshError = clearSession;
    keycloak.onTokenExpired = refreshExpiredToken;
    window.addEventListener("hs:auth-session-expired", clearSession);
    const allowRefetch = createThrottle(5_000);
    const onPermissionsStale = () => {
      if (keycloak.authenticated && allowRefetch()) void dispatch(fetchMyPermissions());
    };
    window.addEventListener(PERMISSIONS_STALE_EVENT, onPermissionsStale);
    const allowStatusRefetch = createThrottle(5_000);
    const onProfileGateStale = () => {
      if (keycloak.authenticated && allowStatusRefetch()) void dispatch(fetchOnboardingStatus());
    };
    window.addEventListener(PROFILE_GATE_STALE_EVENT, onProfileGateStale);
    // Profile may be completed elsewhere (another tab, KYC provider); recover on focus.
    const allowFocusRefetch = createThrottle(30_000);
    const onFocus = () => {
      if (keycloak.authenticated && allowFocusRefetch()) void dispatch(fetchOnboardingStatus());
    };
    window.addEventListener("focus", onFocus);

    initKeycloakSession()
      .then(() => {
        const session = readKeycloakSession();
        if (!active) return;

        dispatch(sessionInitialized(session));
        if (session.authenticated && session.userId) {
          dispatch(fetchCurrentUser({ userId: session.userId }));
          dispatch(fetchMyPermissions());
          dispatch(fetchOnboardingStatus());
          dispatch(fetchFavoriteIds({ userId: session.userId }));
          dispatch(fetchHistoryIds({ userId: session.userId }));
          const returnUrl = sessionStorage.getItem("hs:return-url");
          sessionStorage.removeItem("hs:return-url");
          if (
            window.location.pathname === "/" &&
            returnUrl &&
            isProtectedRoute(returnUrl)
          ) {
            router.replace(returnUrl);
          }
        } else {
          clearProfileBannerDismissed();
          dispatch(userCleared());
          dispatch(favoritesCleared());
          dispatch(historyCleared());
        }
      })
      .catch((error) => {
        console.error("[hs-web-app] Keycloak init failed:", error);
        if (active) {
          dispatch(sessionCleared());
          dispatch(userCleared());
          dispatch(favoritesCleared());
        }
      });

    return () => {
      active = false;
      keycloak.onAuthLogout = undefined;
      keycloak.onAuthRefreshError = undefined;
      keycloak.onTokenExpired = undefined;
      window.removeEventListener("hs:auth-session-expired", clearSession);
      window.removeEventListener(PERMISSIONS_STALE_EVENT, onPermissionsStale);
      window.removeEventListener(PROFILE_GATE_STALE_EVENT, onProfileGateStale);
      window.removeEventListener("focus", onFocus);
    };
  }, [dispatch, router]);

  return children;
}
