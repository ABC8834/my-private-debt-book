import { useState, useEffect } from 'react'
import './App.css'
import { supabase } from './supabase'

function App() {
  const [session, setSession] = useState(null)
const [email, setEmail] = useState('')
const [password, setPassword] = useState('')
const [loading, setLoading] = useState(true)

useEffect(() => {
  supabase.auth.getSession().then(({ data }) => {
    setSession(data.session)
    setLoading(false)
  })

  const { data: listener } = supabase.auth.onAuthStateChange(
    (_event, session) => {
      setSession(session)
    }
  )
  return () => listener.subscription.unsubscribe()
}, [])
  const [borrowers, setBorrowers] = useState([])
  const [showForm, setShowForm] = useState(false)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [amount, setAmount] = useState('')

  const totalDebt = borrowers.reduce((sum, b) => sum + b.amount, 0)

  function addBorrower(e) {
    e.preventDefault()
    if (!name.trim() || Number(amount) <= 0) return

    setBorrowers([
      ...borrowers,
      {
        id: Date.now(),
        name,
        phone,
        amount: Number(amount),
        paid: 0
      }
    ])

    setName('')
    setPhone('')
    setAmount('')
    setShowForm(false)
  }

  return (
    <div className="app">
      <header className="header">
        <div className="brand">
          <div className="brand-icon">M</div>
          <div>
            <h2>My Private Debt Book</h2>
            <p>ကိုယ်ပိုင် အကြွေးစာရင်း</p>
          </div>
        </div>
        <div className="currency">RM (MYR)</div>
      </header>

      <main className="main">
        <div className="welcome">
          <div>
            <h1>မင်္ဂလာပါ 👋</h1>
            <p>သင့်ရဲ့ ငွေချေးစာရင်းကို စီမံခန့်ခွဲပါ။</p>
          </div>
          <button className="add-button" onClick={() => setShowForm(true)}>
            + လူသစ်ထည့်ရန်
          </button>
        </div>

        <section className="stats">
          <div className="stat-card">
            <span>စုစုပေါင်း ချေးငွေ</span>
            <h2>RM {totalDebt.toLocaleString()}</h2>
          </div>
          <div className="stat-card">
            <span>ချေးယူသူဦးရေ</span>
            <h2>{borrowers.length} ဦး</h2>
          </div>
          <div className="stat-card">
            <span>ပြန်ရရှိပြီးငွေ</span>
            <h2>RM 0</h2>
          </div>
        </section>

        {showForm && (
          <form className="borrower-form" onSubmit={addBorrower}>
            <h2>ချေးယူသူအသစ် ထည့်ရန်</h2>
            <label>အမည်</label>
            <input value={name} onChange={e => setName(e.target.value)}
              placeholder="အမည်ထည့်ပါ" required />

            <label>ဖုန်းနံပါတ်</label>
            <input value={phone} onChange={e => setPhone(e.target.value)}
              placeholder="ဖုန်းနံပါတ်ထည့်ပါ" />

            <label>ချေးငွေပမာဏ (RM)</label>
            <input type="number" min="0.01" step="0.01"
              value={amount} onChange={e => setAmount(e.target.value)}
              placeholder="ဥပမာ - 500" required />

            <div className="form-actions">
              <button type="button" className="cancel-button"
                onClick={() => setShowForm(false)}>မလုပ်တော့ပါ</button>
              <button type="submit" className="add-button">သိမ်းမည်</button>
            </div>
          </form>
        )}

        <section className="list-section">
          <h2>ချေးယူသူများစာရင်း</h2>
          {borrowers.length === 0 ? (
            <div className="empty">
              <div className="empty-icon">📒</div>
              <h3>စာရင်း မရှိသေးပါ</h3>
              <p>ပထမဆုံး ချေးယူသူကို ထည့်သွင်းနိုင်ပါပြီ။</p>
            </div>
          ) : (
            borrowers.map(b => (
              <div className="borrower-row" key={b.id}>
                <div>
                  <strong>{b.name}</strong>
                  <p>{b.phone || 'ဖုန်းနံပါတ် မရှိပါ'}</p>
                </div>
                <strong>RM {b.amount.toLocaleString()}</strong>
              </div>
            ))
          )}
        </section>
      </main>
    </div>
  )
}

export default App