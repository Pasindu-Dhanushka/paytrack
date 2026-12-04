import { useState } from 'react';

function BrandMark() {
  return (
    <div className="brand">
      <span className="brand-mark" aria-hidden="true">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="2" y="5" width="20" height="14" rx="2" />
          <line x1="2" y1="10" x2="22" y2="10" />
        </svg>
      </span>
      <span className="brand-name">PayTrack</span>
    </div>
  );
}

function StatusBadge({ status }) {
  const normalized = (status || '').toUpperCase();
  const variantClass =
    normalized === 'APPROVED'
      ? 'badge-approved'
      : normalized === 'REJECTED'
        ? 'badge-rejected'
        : 'badge-pending';

  const label =
    normalized === 'APPROVED'
      ? 'Approved'
      : normalized === 'REJECTED'
        ? 'Rejected'
        : 'Pending';

  return (
    <span className={`badge ${variantClass}`}>
      <span className="badge-dot" aria-hidden="true" />
      {label}
    </span>
  );
}

function formatAmount(amount) {
  const num = Number(amount);
  if (Number.isNaN(num)) return amount;
  return num.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

function App() {
  const [password, setPassword] = useState('');
  const [authHeader, setAuthHeader] = useState('');
  const [expenses, setExpenses] = useState([]);
  const [error, setError] = useState('');

  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('');

  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [reviewingId, setReviewingId] = useState(null);

  async function login(event) {
    event.preventDefault();
    setError('');
    setIsLoggingIn(true);

    const credentials = 'Basic ' + btoa('admin:' + password);

    try {
      const response = await fetch('/api/expenses', {
        headers: { Authorization: credentials }
      });

      if (response.status === 401 || response.status === 403) {
        throw new Error('Invalid username or password');
      }

      if (!response.ok) {
        throw new Error('The server is unavailable. Please try again later.');
      }

      setExpenses(await response.json());
      setAuthHeader(credentials);
      setPassword('');
    } catch (err) {
      setError(err.message);
    } finally {
      setIsLoggingIn(false);
    }
  }

  async function createExpense(event) {
    event.preventDefault();
    setError('');
    setIsCreating(true);

    try {
      const response = await fetch('/api/expenses', {
        method: 'POST',
        headers: {
          Authorization: authHeader,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          title: title.trim(),
          amount: Number(amount),
          category: category.trim()
        })
      });

      if (!response.ok) throw new Error('Failed to create expense');

      const created = await response.json();
      setExpenses(previous => [...previous, created]);
      setTitle('');
      setAmount('');
      setCategory('');
    } catch (err) {
      setError(err.message);
    } finally {
      setIsCreating(false);
    }
  }

  async function reviewExpense(id, action) {
    setError('');
    setReviewingId(id);

    try {
      const response = await fetch(
        `/api/expenses/${id}/${action}`,
        {
          method: 'PATCH',
          headers: { Authorization: authHeader }
        }
      );

      if (!response.ok) throw new Error('Failed to update expense');

      const updated = await response.json();
      setExpenses(previous =>
        previous.map(expense =>
          expense.id === id ? updated : expense
        )
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setReviewingId(null);
    }
  }

  if (!authHeader) {
    return (
      <div className="auth-shell">
        <main className="auth-card">
          <div className="auth-header">
            <BrandMark />
            <h1 className="auth-title">Admin Login</h1>
            <p className="auth-subtitle">Sign in to manage and review expenses.</p>
          </div>

          <form className="form-stack" onSubmit={login}>
            <div className="field">
              <label className="field-label" htmlFor="admin-password">
                Admin password
              </label>
              <input
                id="admin-password"
                className="input"
                type="password"
                placeholder="Enter admin password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                autoComplete="current-password"
                disabled={isLoggingIn}
                required
              />
            </div>

            {error && (
              <div className="alert-error" role="alert">
                {error}
              </div>
            )}

            <button
              type="submit"
              className="btn btn-primary btn-full"
              disabled={isLoggingIn}
            >
              {isLoggingIn ? 'Signing in...' : 'Login'}
            </button>
          </form>
        </main>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <BrandMark />
            <span className="topbar-subtitle">Expense Management Dashboard</span>
          </div>

          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              setAuthHeader('');
              setExpenses([]);
              setError('');
            }}
          >
            Leave Dashboard
          </button>
        </div>
      </header>

      <main className="dashboard-main">
        {error && (
          <div className="alert-error" role="alert">
            {error}
          </div>
        )}

        <section className="card" aria-labelledby="create-expense-heading">
          <div className="card-header">
            <div>
              <h2 id="create-expense-heading" className="card-title">
                Create Expense
              </h2>
              <p className="card-description">
                Submit a new expense entry for review.
              </p>
            </div>
          </div>

          <div className="card-body">
            <form className="expense-form-grid" onSubmit={createExpense}>
              <div className="field">
                <label className="field-label" htmlFor="expense-title">
                  Expense title
                </label>
                <input
                  id="expense-title"
                  className="input"
                  placeholder="e.g. Cloud hosting"
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                  disabled={isCreating}
                  required
                />
              </div>

              <div className="field">
                <label className="field-label" htmlFor="expense-amount">
                  Amount
                </label>
                <input
                  id="expense-amount"
                  className="input"
                  type="number"
                  placeholder="0.00"
                  min="0.01"
                  step="0.01"
                  value={amount}
                  onChange={e => setAmount(e.target.value)}
                  disabled={isCreating}
                  required
                />
              </div>

              <div className="field">
                <label className="field-label" htmlFor="expense-category">
                  Category
                </label>
                <input
                  id="expense-category"
                  className="input"
                  placeholder="e.g. Infrastructure"
                  value={category}
                  onChange={e => setCategory(e.target.value)}
                  disabled={isCreating}
                  required
                />
              </div>

              <div className="btn-submit-cell">
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={isCreating}
                >
                  {isCreating ? 'Adding...' : 'Add Expense'}
                </button>
              </div>
            </form>
          </div>
        </section>

        <section className="card" aria-labelledby="expenses-heading">
          <div className="card-header">
            <div>
              <h2 id="expenses-heading" className="card-title">
                Expenses
              </h2>
              <p className="card-description">
                Review pending submissions and track approval status.
              </p>
            </div>
          </div>

          {expenses.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-icon" aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <polyline points="14 2 14 8 20 8" />
                  <line x1="16" y1="13" x2="8" y2="13" />
                  <line x1="16" y1="17" x2="8" y2="17" />
                </svg>
              </div>
              <p className="empty-state-title">No expenses yet</p>
              <p className="empty-state-text">
                Create your first expense above to get started.
              </p>
            </div>
          ) : (
            <div className="table-wrapper">
              <table className="expense-table">
                <thead>
                  <tr>
                    <th scope="col">Title</th>
                    <th scope="col">Category</th>
                    <th scope="col" className="col-amount">Amount</th>
                    <th scope="col">Status</th>
                    <th scope="col" className="col-actions">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {expenses.map(expense => {
                    const isReviewing = reviewingId === expense.id;
                    return (
                      <tr key={expense.id}>
                        <td>
                          <span className="expense-title">{expense.title}</span>
                        </td>
                        <td>
                          {expense.category ? (
                            <span className="category-tag">{expense.category}</span>
                          ) : (
                            <span className="action-muted">—</span>
                          )}
                        </td>
                        <td className="col-amount">{formatAmount(expense.amount)}</td>
                        <td>
                          <StatusBadge status={expense.status} />
                        </td>
                        <td className="col-actions">
                          {expense.status === 'PENDING' ? (
                            <div className="action-group">
                              <button
                                type="button"
                                className="btn btn-sm btn-approve"
                                onClick={() => reviewExpense(expense.id, 'approve')}
                                disabled={isReviewing}
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                className="btn btn-sm btn-reject"
                                onClick={() => reviewExpense(expense.id, 'reject')}
                                disabled={isReviewing}
                              >
                                Reject
                              </button>
                            </div>
                          ) : (
                            <span className="action-muted">Reviewed</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

export default App;
