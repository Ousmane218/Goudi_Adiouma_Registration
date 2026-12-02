import { type FormEvent, useCallback, useEffect, useState } from 'react';
import {
  checkIsOrganizer,
  fetchAllRegistrations,
  type Registration,
  signInOrganizer,
  signOutOrganizer,
  submitRegistration,
  supabase,
} from './lib/supabase';

interface StatusBanner {
  type: 'success' | 'error';
  text: string;
}

export function App() {
  const [fullName, setFullName] = useState('');
  const [dormitory, setDormitory] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [status, setStatus] = useState<StatusBanner | null>(null);

  const [isOrganizer, setIsOrganizer] = useState(false);
  const [showSignIn, setShowSignIn] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [registrations, setRegistrations] = useState<Registration[]>([]);
  const [isLoadingList, setIsLoadingList] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const loadRegistrations = useCallback(async () => {
    setListError(null);
    setIsLoadingList(true);
    try {
      const rows = await fetchAllRegistrations();
      setRegistrations(rows);
    } catch (err) {
      setListError(
        err instanceof Error
          ? err.message
          : 'Could not load registrations. Please try again.'
      );
    } finally {
      setIsLoadingList(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function syncOrganizerStatus() {
      const authorized = await checkIsOrganizer();
      if (active) {
        setIsOrganizer(authorized);
        if (!authorized) {
          setRegistrations([]);
        }
      }
    }

    void syncOrganizerStatus();

    if (!supabase) {
      return () => {
        active = false;
      };
    }

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) {
        if (active) {
          setIsOrganizer(false);
          setRegistrations([]);
        }
        return;
      }
      void syncOrganizerStatus();
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (isOrganizer) {
      void loadRegistrations();
    }
  }, [isOrganizer, loadRegistrations]);

  async function handleRegistrationSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus(null);

    const trimmedName = fullName.trim();
    const trimmedDorm = dormitory.trim();

    if (!trimmedName || !trimmedDorm) {
      setStatus({
        type: 'error',
        text: 'Please enter both Full Name and Dormitory.',
      });
      return;
    }

    setIsSubmitting(true);
    try {
      await submitRegistration(trimmedName, trimmedDorm);
      setFullName('');
      setDormitory('');
      setStatus({
        type: 'success',
        text: 'Registration saved.',
      });
      if (isOrganizer) {
        void loadRegistrations();
      }
    } catch (err) {
      setStatus({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Could not save your registration. Please try again.',
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleOrganizerSignIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAuthError(null);
    setIsSigningIn(true);

    try {
      await signInOrganizer(email, password);
      setIsOrganizer(true);
      setShowSignIn(false);
      setPassword('');
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Unable to sign in. Please try again.'
      );
    } finally {
      setIsSigningIn(false);
    }
  }

  async function handleOrganizerSignOut() {
    setExportError(null);
    setListError(null);
    await signOutOrganizer();
    setIsOrganizer(false);
    setRegistrations([]);
  }

  async function handleDownloadPdf() {
    setExportError(null);
    setIsExporting(true);

    try {
      const latestRegistrations = await fetchAllRegistrations();
      setRegistrations(latestRegistrations);
      const { downloadRegistrationsPdf } = await import('./lib/pdf');
      await downloadRegistrationsPdf(latestRegistrations);
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : 'Could not generate PDF. Please try again.'
      );
    } finally {
      setIsExporting(false);
    }
  }

  return (
    <main className="page">
      <div className="container">
        <section className="card">
          <header className="card-header">
            <p className="eyebrow">Dahira Touba DAUST</p>
            <h1 className="title">Guddi Adiouma Registration</h1>
          </header>

          <form className="form" onSubmit={handleRegistrationSubmit} noValidate>
            <div className="field">
              <label htmlFor="fullName">Full Name</label>
              <input
                id="fullName"
                name="fullName"
                type="text"
                required
                maxLength={120}
                autoComplete="name"
                enterKeyHint="next"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="dormitory">Dormitory</label>
              <input
                id="dormitory"
                name="dormitory"
                type="text"
                required
                maxLength={100}
                autoComplete="off"
                enterKeyHint="done"
                value={dormitory}
                onChange={(e) => setDormitory(e.target.value)}
              />
            </div>

            <button
              className={`btn btn-primary${isSubmitting ? ' is-loading' : ''}`}
              type="submit"
              disabled={isSubmitting}
              aria-busy={isSubmitting}
            >
              {isSubmitting ? 'Saving...' : 'Register'}
            </button>

            {status && (
              <p
                className={`status-message ${
                  status.type === 'error' ? 'status-error' : 'status-success'
                }`}
                role={status.type === 'error' ? 'alert' : 'status'}
                aria-live="polite"
              >
                {status.text}
              </p>
            )}
          </form>
        </section>

        {isOrganizer && (
          <section
            className="card organizer-list-card"
            aria-label="Registered students"
          >
            <div className="organizer-list-header">
              <div>
                <p className="eyebrow">Organizer</p>
                <h2 className="list-title">
                  Registered Students ({registrations.length})
                </h2>
              </div>
              <button
                className="refresh-link"
                type="button"
                onClick={() => void loadRegistrations()}
                disabled={isLoadingList}
              >
                {isLoadingList ? 'Refreshing...' : 'Refresh'}
              </button>
            </div>

            {listError && (
              <p className="status-message status-error" role="alert">
                {listError}
              </p>
            )}

            {!listError && isLoadingList && registrations.length === 0 ? (
              <p className="list-empty">Loading registrations...</p>
            ) : !listError && registrations.length === 0 ? (
              <p className="list-empty">No registrations yet.</p>
            ) : !listError ? (
              <div className="table-wrap">
                <table className="registrations-table">
                  <thead>
                    <tr>
                      <th scope="col">Full Name</th>
                      <th scope="col">Dormitory</th>
                    </tr>
                  </thead>
                  <tbody>
                    {registrations.map((student) => (
                      <tr key={student.id}>
                        <td>{student.full_name}</td>
                        <td>{student.dormitory}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}

            <div className="organizer-export">
              <button
                className={`btn btn-secondary${isExporting ? ' is-loading' : ''}`}
                type="button"
                onClick={handleDownloadPdf}
                disabled={isExporting}
                aria-busy={isExporting}
              >
                {isExporting ? 'Preparing PDF...' : 'Download PDF'}
              </button>

              {exportError && (
                <p className="status-message status-error" role="alert">
                  {exportError}
                </p>
              )}
            </div>
          </section>
        )}

        <div className="footer-link">
          {isOrganizer ? (
            <button
              className="discreet-link"
              type="button"
              onClick={handleOrganizerSignOut}
            >
              Sign out
            </button>
          ) : (
            <button
              className="discreet-link"
              type="button"
              aria-expanded={showSignIn}
              onClick={() => {
                setAuthError(null);
                setShowSignIn((open) => !open);
              }}
            >
              Organizer sign in
            </button>
          )}
        </div>

        {!isOrganizer && showSignIn && (
          <section
            className="card organizer-signin-card"
            aria-label="Organizer sign in"
          >
            <h2 className="signin-title">Organizer sign in</h2>

            <form className="form" onSubmit={handleOrganizerSignIn}>
              <div className="field">
                <label htmlFor="organizerEmail">Email</label>
                <input
                  id="organizerEmail"
                  name="email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              <div className="field">
                <label htmlFor="organizerPassword">Password</label>
                <input
                  id="organizerPassword"
                  name="password"
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>

              {authError && (
                <p className="status-message status-error" role="alert">
                  {authError}
                </p>
              )}

              <div className="signin-actions">
                <button
                  className="btn btn-ghost"
                  type="button"
                  onClick={() => {
                    setShowSignIn(false);
                    setAuthError(null);
                  }}
                >
                  Cancel
                </button>
                <button
                  className={`btn btn-primary${isSigningIn ? ' is-loading' : ''}`}
                  type="submit"
                  disabled={isSigningIn}
                  aria-busy={isSigningIn}
                >
                  {isSigningIn ? 'Signing in...' : 'Sign in'}
                </button>
              </div>
            </form>
          </section>
        )}
      </div>
    </main>
  );
}

export default App;
