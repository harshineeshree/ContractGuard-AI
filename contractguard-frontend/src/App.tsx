import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import "./App.css";
import { AuthPage } from "./components/AuthPage";
import { Workspace } from "./components/Workspace";
import { supabase } from "./lib/supabase";
import { Sheet, Spinner } from "./design-system";
import { cleanAuthParamsFromUrl, readLinkError } from "./lib/authMessages";

// Read before Supabase tidies the address bar: a failed email link
// (for example an expired one) leaves its reason there.
const LINK_ERROR = readLinkError();

function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [recovery, setRecovery] = useState(false);
  const [notice, setNotice] = useState<string | null>(LINK_ERROR);

  useEffect(() => {
    if (!supabase) return;

    // getSession also finishes any sign-in that arrived in the URL
    // (email confirmation, password reset or Google).
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setReady(true);
      cleanAuthParamsFromUrl();
    });

    const { data } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (event === "PASSWORD_RECOVERY") setRecovery(true);
      if (event === "SIGNED_IN") setNotice(null);
      setSession(nextSession);
    });

    return () => data.subscription.unsubscribe();
  }, []);

  if (!supabase) {
    return (
      <div className="auth">
        <Sheet as="section" elevation="raised" padding="lg" enter>
          <h2 className="auth-heading">Sign-in isn't set up</h2>
          <p className="auth-sub">
            Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to the frontend settings
            (contractguard-frontend/.env.local locally, or the Vercel project settings), then
            restart or redeploy.
          </p>
        </Sheet>
      </div>
    );
  }

  if (!ready) {
    return (
      <div className="auth-loading ds-fade-in" aria-busy="true">
        <Spinner tone="accent" />
        Loading…
      </div>
    );
  }

  if (!session || recovery) {
    return (
      <AuthPage
        key={recovery ? "recovery" : "auth"}
        recovery={recovery}
        notice={notice}
        onRecoveryDone={() => setRecovery(false)}
      />
    );
  }

  const signOut = () => {
    supabase?.auth.signOut();
  };

  const expireSession = () => {
    setNotice("Your session has expired. Sign in again to continue.");
    supabase?.auth.signOut();
  };

  return (
    <Workspace
      key={session.user.id}
      session={session}
      onSignOut={signOut}
      onSessionExpired={expireSession}
    />
  );
}

export default App;
