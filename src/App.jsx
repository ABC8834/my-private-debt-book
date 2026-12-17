import { useState, useEffect } from 'react'
import './App.css'
import { supabase } from './supabase'

async function compressImage(file) {
  const image = await createImageBitmap(file)

  const maxSize = 1200
  const scale = Math.min(
    1,
    maxSize / Math.max(image.width, image.height)
  )

  const canvas = document.createElement('canvas')
  canvas.width = Math.round(image.width * scale)
  canvas.height = Math.round(image.height * scale)

  const ctx = canvas.getContext('2d')
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
  image.close()

  const blob = await new Promise(resolve =>
    canvas.toBlob(resolve, 'image/jpeg', 0.75)
  )

  if (!blob) throw new Error('ဓာတ်ပုံပြင်ဆင်မရပါ။')

  return new File([blob], 'profile-photo.jpg', {
    type: 'image/jpeg'
  })
}
function App() {
  const [session, setSession] = useState(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(true)
  const [borrowers, setBorrowers] = useState([])
  const [selectedBorrower, setSelectedBorrower] = useState(null)
  const [loans, setLoans] = useState([])
  const [repayments, setRepayments] = useState([])
  const [showForm, setShowForm] = useState(false)
  const [showRepaymentForm, setShowRepaymentForm] = useState(false)
const [selectedLoan, setSelectedLoan] = useState(null)
const [repaymentAmount, setRepaymentAmount] = useState('')
const [paymentDate, setPaymentDate] = useState(new Date().toISOString().slice(0, 10))
const [repaymentNote, setRepaymentNote] = useState('')
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [itemName, setItemName] = useState('')
  const [quantity, setQuantity] = useState('')
  const [amount, setAmount] = useState('')
  const [loanDate, setLoanDate] = useState(
    new Date().toISOString().slice(0, 10)
  )
  const [note, setNote] = useState('')
  const [profilePhoto, setProfilePhoto] = useState(null)
const [photoPreview, setPhotoPreview] = useState('')
const [profilePhotoUrl, setProfilePhotoUrl] = useState('')
const [borrowerPhotoUrls, setBorrowerPhotoUrls] = useState({})
const [showAddLoanForm, setShowAddLoanForm] = useState(false)
const [newLoanItem, setNewLoanItem] = useState('')
const [newLoanQuantity, setNewLoanQuantity] = useState('')
const [newLoanAmount, setNewLoanAmount] = useState('')
const [newLoanDate, setNewLoanDate] = useState(
  new Date().toISOString().slice(0, 10)
)
const [newLoanNote, setNewLoanNote] = useState('')
  const [message, setMessage] = useState('')
 
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setLoading(false)
    })

    const { data: listener } =
      supabase.auth.onAuthStateChange((_event, session) => {
        setSession(session)
      })

    return () => listener.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (session) loadData()
  }, [session])
useEffect(() => {
  async function loadProfilePhoto() {
    if (!selectedBorrower?.photo_path) {
      setProfilePhotoUrl('')
      return
    }

    const { data, error } = await supabase.storage
      .from('profile-photos')
      .createSignedUrl(selectedBorrower.photo_path, 3600)

    if (error) {
      console.log('Photo error:', error.message)
      setProfilePhotoUrl('')
      return
    }

    setProfilePhotoUrl(data.signedUrl)
  }

  loadProfilePhoto()
}, [selectedBorrower])

useEffect(() => {
  async function loadBorrowerPhotos() {
    const photoEntries = await Promise.all(
      borrowers
        .filter(b => b.photo_path)
        .map(async b => {
          const { data, error } = await supabase.storage
            .from('profile-photos')
            .createSignedUrl(b.photo_path, 3600)

          if (error) return [b.id, '']

          return [b.id, data.signedUrl]
        })
    )

    setBorrowerPhotoUrls(Object.fromEntries(photoEntries))
  }

  loadBorrowerPhotos()
}, [borrowers])

  async function loadData() {
    const [b, l, r] = await Promise.all([
      supabase.from('borrowers').select('*').order('created_at', { ascending: false }),
      supabase.from('loans').select('*'),
      supabase.from('repayments').select('*')
    ])

    if (b.error || l.error || r.error) {
      setMessage('စာရင်းဖတ်မရပါ။ Database ကို ပြန်စစ်ပါ။')
      return
    }

    setBorrowers(b.data || [])
    setLoans(l.data || [])
    setRepayments(r.data || [])
  }

  async function login(e) {
    e.preventDefault()
    setMessage('')

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password
    })

    if (error) setMessage(error.message)
  }



async function addRepayment(e) {
  e.preventDefault()
  setMessage('')

  if (!selectedBorrower || Number(repaymentAmount) <= 0) {
    setMessage('ပြန်ဆပ်ငွေကို မှန်ကန်စွာ ဖြည့်ပါ။')
    return
  }

  const { data: loans, error: loansError } = await supabase
    .from('loans')
    .select('id, amount, loan_date')
    .eq('borrower_id', selectedBorrower.id)
    .eq('owner_id', session.user.id)

  if (loansError || !loans || loans.length === 0) {
    setMessage('အကြွေးစာရင်း ရှာမတွေ့ပါ။')
    return
  }

  // Support both YYYY-MM-DD and DD/MM/YYYY loan-date formats.
  const getLoanDateTime = value => {
    if (!value) return 0

    const dateText = String(value).trim()
    let year
    let month
    let day

    if (/^\d{4}-\d{2}-\d{2}$/.test(dateText)) {
      ;[year, month, day] = dateText.split('-').map(Number)
    } else {
      const parts = dateText.split('/')
      if (parts.length !== 3) return 0
      ;[day, month, year] = parts.map(Number)
    }

    const timestamp = new Date(year, month - 1, day).getTime()
    return Number.isFinite(timestamp) ? timestamp : 0
  }

  const orderedLoans = [...loans].sort(
    (a, b) => getLoanDateTime(a.loan_date) - getLoanDateTime(b.loan_date)
  )

  const loanIds = orderedLoans.map(loan => loan.id)

  const { data: payments, error: paymentsError } = await supabase
    .from('repayments')
    .select('loan_id, amount')
    .in('loan_id', loanIds)
    .eq('owner_id', session.user.id)

  if (paymentsError || !payments) {
    setMessage('ပြန်ဆပ်မှတ်တမ်း စစ်မရပါ။')
    return
  }

  let remainingPayment = Number(repaymentAmount)
  const newPayments = []

  for (const loan of orderedLoans) {
    const paid = payments
      .filter(p => p.loan_id === loan.id)
      .reduce((sum, p) => sum + Number(p.amount || 0), 0)

    const balance = Math.max(0, Number(loan.amount) - paid)

    if (balance <= 0) continue

    const allocated = Math.min(remainingPayment, balance)

    if (allocated > 0) {
      newPayments.push({
        owner_id: session.user.id,
        loan_id: loan.id,
        amount: allocated,
        payment_date: paymentDate,
        note: repaymentNote.trim()
      })

      remainingPayment -= allocated
    }

    if (remainingPayment <= 0.009) break
  }

  if (remainingPayment > 0.009) {
    setMessage('ပြန်ဆပ်ငွေသည် ကျန်ရှိသောအကြွေးထက် များနေပါသည်။')
    return
  }

  const { error } = await supabase
    .from('repayments')
    .insert(newPayments)

  if (error) {
    setMessage('ပြန်ဆပ်ငွေ သိမ်းမရပါ: ' + error.message)
    return
  }

  setRepaymentAmount('')
  setRepaymentNote('')
  setShowRepaymentForm(false)
  setSelectedLoan(null)

  await loadData()
  setSelectedBorrower(null)

  setMessage('ပြန်ဆပ်ငွေ အောင်မြင်စွာ သိမ်းပြီးပါပြီ။')
}


async function addLoanToBorrower(e) {
  e.preventDefault()
  setMessage('')

  if (!selectedBorrower || !newLoanItem.trim() ||
      !newLoanQuantity.trim() || Number(newLoanAmount) <= 0) {
    setMessage('အချက်အလက်များ မှန်ကန်စွာ ဖြည့်ပါ။')
    return
  }

  const { error } = await supabase.from('loans').insert({
    owner_id: session.user.id,
    borrower_id: selectedBorrower.id,
    item_name: newLoanItem.trim(),
    quantity: newLoanQuantity.trim(),
    amount: Number(newLoanAmount),
    loan_date: newLoanDate,
    note: newLoanNote.trim()
  })

  if (error) {
    setMessage('အကြွေးထပ်ထည့်မရပါ: ' + error.message)
    return
  }

  setNewLoanItem('')
  setNewLoanQuantity('')
  setNewLoanAmount('')
  setNewLoanNote('')
  setShowAddLoanForm(false)
  setMessage('အကြွေးအသစ် အောင်မြင်စွာ ထည့်ပြီးပါပြီ။')

  await loadData()
}
  async function logout() {
    await supabase.auth.signOut()
  }

  async function addBorrower(e) {
  e.preventDefault()
  setMessage('')

  if (
    !name.trim() ||
    !itemName.trim() ||
    Number(amount) <= 0 ||
    !quantity.trim()
  ) {
    setMessage('အချက်အလက်အားလုံး မှန်ကန်စွာ ဖြည့်ပါ။')
    return
  }
if (!session?.user?.id) {
  setMessage('အကောင့်ဝင်မှု မမှန်ပါ။ ပြန်ဝင်ပါ။')
  return
}
  const user = session.user

 let photoPath = null

if (profilePhoto) {
  const filePath = `${user.id}/${Date.now()}-${profilePhoto.name}`

  const { data: uploadedPhoto, error: photoError } =
    await supabase.storage
      .from('profile-photos')
.upload(filePath, await compressImage(profilePhoto), {
  contentType: 'image/jpeg'
})

  if (photoError) {
    setMessage('ဓာတ်ပုံသိမ်းမရပါ: ' + photoError.message)
    return
  }

  photoPath = uploadedPhoto.path
}

const { data: borrower, error: borrowerError } =
  await supabase.from('borrowers').insert({
    owner_id: user.id,
    name: name.trim(),
    phone: phone.trim(),
    photo_path: photoPath
  }).select().single()
  if (borrowerError) {
    setMessage('သိမ်းမရပါ: ' + borrowerError.message)
    return
  }

  const { error: loanError } = await supabase.from('loans').insert({
    owner_id: user.id,
    borrower_id: borrower.id,
    item_name: itemName.trim(),
    quantity: quantity.trim(),
    amount: Number(amount),
    loan_date: loanDate,
    note: note.trim()
  })

  if (loanError) {
    setMessage('ချေးငွေ သိမ်းမရပါ: ' + loanError.message)
    return
  }

  setName('')
  setPhone('')
  setItemName('')
  setQuantity('')
  setAmount('')
  setNote('')
  setShowForm(false)
  setMessage('အောင်မြင်စွာ သိမ်းပြီးပါပြီ။')

  await loadData()
}

async function updateBorrowerPhoto(e) {
  e.preventDefault()

  if (!selectedBorrower || !profilePhoto) {
    setMessage('ဓာတ်ပုံရွေးပေးပါ။')
    return
  }

  if (!session?.user?.id) {
    setMessage('အကောင့်ပြန်ဝင်ပါ။')
    return
  }

  const filePath = `${session.user.id}/${Date.now()}-${profilePhoto.name}`

  const { data, error } = await supabase.storage
    .from('profile-photos')
.upload(filePath, await compressImage(profilePhoto), {
  contentType: 'image/jpeg'
})

  if (error) {
    setMessage('ဓာတ်ပုံသိမ်းမရပါ: ' + error.message)
    return
  }

  const { error: updateError } = await supabase
    .from('borrowers')
    .update({ photo_path: data.path })
    .eq('id', selectedBorrower.id)
    .eq('owner_id', session.user.id)

  if (updateError) {
    setMessage('Profile ပုံပြောင်းမရပါ: ' + updateError.message)
    return
  }

  setSelectedBorrower({
    ...selectedBorrower,
    photo_path: data.path
  })

  setProfilePhoto(null)
  setPhotoPreview('')
  setMessage('Profile ပုံ အောင်မြင်စွာ သိမ်းပြီးပါပြီ။')

  await loadData()
}

 const balance = loans.reduce((sum, loan) => {
  const paid = repayments
    .filter(payment => payment.loan_id === loan.id)
    .reduce((total, payment) => total + Number(payment.amount || 0), 0)

  return sum + Math.max(0, Number(loan.amount || 0) - paid)
}, 0)

const totalDebt = balance
const totalPaid = 0
const activeBorrowerCount = borrowers.filter(b => {
  const borrowerLoans = loans.filter(
    loan => loan.borrower_id === b.id
  )

  const loanIds = borrowerLoans.map(loan => loan.id)

  const debt = borrowerLoans.reduce(
    (sum, loan) => sum + Number(loan.amount || 0), 0
  )

  const paid = repayments
    .filter(p => loanIds.includes(p.loan_id))
    .reduce((sum, p) => sum + Number(p.amount || 0), 0)

  return debt - paid > 0.009
}).length

  if (loading) return <div className="app">ခဏစောင့်ပါ...</div>

  if (!session) {
    return (
      <div className="app">
        <main className="main">
<div className="login-header">
  <h1>My Private Debt Book</h1>
  <p>ကိုယ်ပိုင် အကြွေးစာရင်း</p>
</div>
          <form className="borrower-form" onSubmit={login}>
            <h2>အကောင့်ဝင်ရန်</h2>
            <label>Email</label>
            <input type="email" value={email}
              onChange={e => setEmail(e.target.value)} required />
            <label>Password</label>
            <input type="password" value={password}
              onChange={e => setPassword(e.target.value)} required />
            <button className="add-button" type="submit">
              ဝင်မည်
            </button>
            {message && <p>{message}</p>}
          </form>
        </main>
      </div>
    )
  }

  return (
    <div className="app">
{!selectedBorrower && !showForm && (
  <header className="header">
    <div className="brand">
      <div className="brand-icon">M</div>
      <div>
        <h2>My Private Debt Book</h2>
        <p>ကိုယ်ပိုင် အကြွေးစာရင်း</p>
      </div>
    </div>
    <div className="currency">RM (MYR)</div>
    <button onClick={logout}>ထွက်မည်</button>
  </header>
)}

      <main className="main">
{!showForm && !selectedBorrower && (
        <div className="welcome">
          <div>
            <h1>မင်္ဂလာပါ 👋</h1>
            <p>သင့်ရဲ့ အကြွေးစာရင်းကို စီမံခန့်ခွဲပါ။</p>
          </div>
          <button className="add-button"
            onClick={() => setShowForm(true)}>
            + လူသစ်ထည့်ရန်
          </button>
        </div>
        )}

{!showForm && !selectedBorrower && (
  <div className="debt-banner">
    <div>
      <p>စုစုပေါင်း ကျန်ရှိသောအကြွေး</p>
      <h1>RM {balance.toLocaleString()}</h1>
      <span>လက်ရှိ အကြွေးစာရင်း</span>
    </div>
    <div className="debt-banner-icon">💰</div>
  </div>
)}

{!showForm && !selectedBorrower && (
  <section className="stats-container">
          <div className="stat-card">
            <span>စုစုပေါင်း ချေးငွေ</span>
            <h2>RM {totalDebt.toLocaleString()}</h2>
          </div>
          <div className="stat-card">
<span>ချေးယူသူဦးရေ</span>
<h2>{activeBorrowerCount} ဦး</h2>
          </div>

          <div className="stat-card">
            <span>ကျန်ရှိသောအကြွေး</span>
            <h2>RM {balance.toLocaleString()}</h2>
          </div>
        </section>
        )}

        {message && <p>{message}</p>}

        {showForm && (

<form className="borrower-form" onSubmit={addBorrower}>
  <button
  type="button"
  className="cancel-button"
  onClick={() => setShowForm(false)}
>
  ← စာရင်းသို့ပြန်သွားရန်
</button>
  <h2>ချေးယူသူအသစ်နှင့် အကြွေးစာရင်းထည့်ရန်</h2>

  <label>ချေးယူသူအမည်</label>
  <input
    value={name}
    onChange={e => setName(e.target.value)}
    placeholder="အမည်ထည့်ပါ"
    required
  />

  <label>ဖုန်းနံပါတ်</label>
  <input
    value={phone}
    onChange={e => setPhone(e.target.value)}
    placeholder="ဖုန်းနံပါတ်ထည့်ပါ"
  />

  <label>Profile ဓာတ်ပုံ</label>
  <input
    type="file"
    accept="image/*"
    onChange={e => {
      const file = e.target.files[0]
      if (file) {
        setProfilePhoto(file)
        setPhotoPreview(URL.createObjectURL(file))
      }
    }}
  />

  {photoPreview && (
    <img
      src={photoPreview}
      alt="Profile"
      style={{
        width: '100px',
        height: '100px',
        objectFit: 'cover',
        borderRadius: '50%'
      }}
    />
  )}

  <label>ဘယ်ပစ္စည်းယူသလဲ</label>
  <input
    value={itemName}
    onChange={e => setItemName(e.target.value)}
    placeholder="ဥပမာ - ဆန်၊ ဆီ၊ ဖုန်း"
    required
  />

  <label>အရေအတွက်</label>
  <input
    value={quantity}
    onChange={e => setQuantity(e.target.value)}
    placeholder="ဥပမာ - ၂ အိတ်၊ ၃ ခု"
    required
  />

  <label>စုစုပေါင်းတန်ဖိုး (RM)</label>
  <input
type="number"
min="0.01"
step="0.01"
inputMode="decimal"
value={amount}
onChange={e => setAmount(e.target.value)}
onWheel={e => e.currentTarget.blur()}
placeholder="ဥပမာ - 500"
required
/>
  <label>ချေးယူသည့်နေ့ (နေ့/လ/နှစ်)</label>
  <input
    type="text"
    value={loanDate}
    onChange={e => setLoanDate(e.target.value)}
    placeholder="DD/MM/YYYY"
    required
  />

  <label>မှတ်ချက်</label>
  <input
    value={note}
    onChange={e => setNote(e.target.value)}
    placeholder="မှတ်ချက်ထည့်ပါ"
  />

<div
  className="form-actions"
  style={{
    position: 'relative',
    top: '-25px',
    zIndex: 10
  }}
>
    <button
      type="button"
      className="cancel-button"
      onClick={() => setShowForm(false)}
    >
      မလုပ်တော့ပါ
    </button>
    <button type="submit" className="add-button">
      သိမ်းမည်
    </button>
  </div>
</form>
        )}

<section className="list-section">
{!showForm && !selectedBorrower && <h2>ချေးယူသူများစာရင်း</h2>}

  {selectedBorrower ? (
    <div className="borrower-form">
      <button
        type="button"
        className="cancel-button"
        onClick={() => setSelectedBorrower(null)}
      >
        ← စာရင်းသို့ပြန်သွားရန်
      </button>

<h2>အကြွေးသမား Profile</h2>

{profilePhotoUrl ? (
  <img
    src={profilePhotoUrl}
    alt="Profile"
    style={{
      width: '120px',
      height: '120px',
      borderRadius: '50%',
      objectFit: 'cover',
      margin: '10px auto',
      display: 'block'
    }}
  />
) : (
  <div style={{
    width: '120px',
    height: '120px',
    borderRadius: '50%',
    background: '#ecfdf5',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    margin: '10px auto',
    fontSize: '40px'
  }}>
    👤
  </div>
)}


<form onSubmit={updateBorrowerPhoto} className="borrower-form">
  <label>Profile ပုံထည့်ရန် / ပြောင်းရန်</label>

  <input
    type="file"
    accept="image/*"
    onChange={e => {
      const file = e.target.files[0]
      if (file) {
        setProfilePhoto(file)
        setPhotoPreview(URL.createObjectURL(file))
      }
    }}
  />

  {photoPreview && (
    <img
      src={photoPreview}
      alt="Preview"
      style={{
        width: '100px',
        height: '100px',
        objectFit: 'cover',
        borderRadius: '50%'
      }}
    />
  )}

  <button type="submit" className="add-button">
    ပုံသိမ်းမည်
  </button>
</form>

<h3>{selectedBorrower.name}</h3>
<p>ဖုန်းနံပါတ် - {selectedBorrower.phone || 'မရှိပါ'}</p>

      {(() => {
        const profileLoans = loans.filter(
          loan => loan.borrower_id === selectedBorrower.id
        )

        const profileLoanIds = profileLoans.map(loan => loan.id)

        const profilePayments = repayments.filter(
          payment => profileLoanIds.includes(payment.loan_id)
        )

        const debt = profileLoans.reduce(
          (sum, loan) => sum + Number(loan.amount || 0), 0
        )

        const paid = profilePayments.reduce(
          (sum, payment) => sum + Number(payment.amount || 0), 0
        )

        return (
          <>
            <div className="stats">
              <div className="stat-card">
                <span>စုစုပေါင်းအကြွေး</span>
                <h2>RM {debt.toLocaleString()}</h2>
              </div>

              <div className="stat-card">
                <span>ပြန်ဆပ်ပြီး</span>
                <h2>RM {paid.toLocaleString()}</h2>
              </div>

              <div className="stat-card">
                <span>ကျန်ငွေ</span>
                <h2>RM {(debt - paid).toLocaleString()}</h2>
              </div>
            </div>

            <h3>အကြွေးယူထားသည့် မှတ်တမ်းများ</h3>

            <button
  type="button"
  className="add-button"
  onClick={() => setShowAddLoanForm(!showAddLoanForm)}
>
  + အကြွေးထပ်ယူရန်
</button>

{showAddLoanForm && (
  <form className="borrower-form" onSubmit={addLoanToBorrower}>
    <h3>အကြွေးအသစ်ထည့်ရန်</h3>

    <label>ပစ္စည်းအမည်</label>
    <input
      value={newLoanItem}
      onChange={e => setNewLoanItem(e.target.value)}
      required
    />

    <label>အရေအတွက်</label>
    <input
      value={newLoanQuantity}
      onChange={e => setNewLoanQuantity(e.target.value)}
      required
    />

    <label>ငွေပမာဏ (RM)</label>
<input
  type="number"
  min="0.01"
  step="0.01"
  inputMode="decimal"
  value={newLoanAmount}
  onChange={e => setNewLoanAmount(e.target.value)}
  onWheel={e => e.currentTarget.blur()}
  required
/>

    <label>ချေးယူသည့်နေ့</label>
    <input

  type="text"
  placeholder="DD/MM/YYYY"
  value={newLoanDate.split('-').reverse().join('/')}
  onChange={e => {
    const value = e.target.value
    const parts = value.split('/')

    if (parts.length === 3) {
      const [day, month, year] = parts

      if (day.length === 2 && month.length === 2 && year.length === 4) {
        setNewLoanDate(`${year}-${month}-${day}`)
      }
    }
  }}
  required
/>

    <label>မှတ်ချက်</label>
    <input
      value={newLoanNote}
      onChange={e => setNewLoanNote(e.target.value)}
    />

    <button type="submit" className="add-button">
      သိမ်းမည်
    </button>
  </form>
)}

            <button
              type="button"
              className="add-button"
              onClick={() => {
                setSelectedLoan(null)
                setShowRepaymentForm(true)
              }}
            >
              + ပြန်ဆပ်ငွေထည့်ရန်
            </button>

            {showRepaymentForm && (
              <form className="borrower-form" onSubmit={addRepayment}>
                <h3>ပြန်ဆပ်ငွေထည့်ရန်</h3>

                <label>ပြန်ဆပ်ငွေ (RM)</label>
<input
  type="number"
  min="0.01"
  step="0.01"
  inputMode="decimal"
  value={repaymentAmount}
  onChange={e => setRepaymentAmount(e.target.value)}
  onWheel={e => e.currentTarget.blur()}
  required
/>

                <label>ပြန်ဆပ်သည့်နေ့</label>
                <input
                  type="date"
                  lang="en-GB"
                  value={paymentDate}
                  onChange={e => setPaymentDate(e.target.value)}
                  required
                />

                <label>မှတ်ချက်</label>
                <input
                  value={repaymentNote}
                  onChange={e => setRepaymentNote(e.target.value)}
                />

<div
  className="form-actions"
  style={{
    position: 'relative',
    top: '-25px',
    zIndex: 10
  }}
>
                  <button
                    type="button"
                    className="cancel-button"
                    onClick={() => {
                      setShowRepaymentForm(false)
                      setSelectedLoan(null)
                    }}
                  >
                    မလုပ်တော့ပါ
                  </button>

                  <button type="submit" className="add-button">
                    သိမ်းမည်
                  </button>
                </div>
              </form>
            )}

            {profileLoans.map(loan => {
              const loanPayments = profilePayments.filter(
                payment => payment.loan_id === loan.id
              )

              const loanPaid = loanPayments.reduce(
                (sum, payment) => sum + Number(payment.amount || 0), 0
              )

              return (
                <div className="borrower-row" key={loan.id}>
                  <strong>{loan.item_name}</strong>
                  <p>အရေအတွက် - {loan.quantity}</p>
                  <p>တန်ဖိုး - RM {Number(loan.amount).toLocaleString()}</p>
                  <p>ယူသည့်နေ့ - {loan.loan_date}</p>
                  <p>ပြန်ဆပ်ပြီး - RM {loanPaid.toLocaleString()}</p>
                  <p>ကျန်ငွေ - RM {(Number(loan.amount) - loanPaid).toLocaleString()}</p>

                  <h4>ပြန်ဆပ်ထားသည့် မှတ်တမ်း</h4>

                  {loanPayments.length === 0 ? (
                    <p>ပြန်ဆပ်ထားမှု မရှိသေးပါ။</p>
                  ) : (
                    loanPayments.map(payment => (
                      <p key={payment.id}>
                        RM {Number(payment.amount).toLocaleString()}
                        {' | '}{payment.payment_date}
                        {' | '}{payment.note || ''}
                      </p>
                    ))
                  )}
                </div>
              )
            })}
          </>
        )
      })()}
    </div>
  ) : (
    borrowers.length === 0 ? (
      <div className="empty">
        <div className="empty-icon">📒</div>
        <h3>စာရင်း မရှိသေးပါ</h3>
        <p>ပထမဆုံး ချေးယူသူကို ထည့်နိုင်ပါပြီ။</p>
      </div>
    ) : (

 <>
{!showForm && <h3>လက်ရှိ အကြွေးကျန်သူများ</h3>}

{showForm ? null : (
  <div className="borrower-card-grid">
  {borrowers.filter(b => {
    const borrowerLoans = loans.filter(
      loan => loan.borrower_id === b.id
    )
    const loanIds = borrowerLoans.map(loan => loan.id)

    const debt = borrowerLoans.reduce(
      (sum, loan) => sum + Number(loan.amount || 0), 0
    )

    const paid = repayments
      .filter(p => loanIds.includes(p.loan_id))
      .reduce((sum, p) => sum + Number(p.amount || 0), 0)
    return debt - paid > 0.009
}).sort((a, b) => {
  const getRemaining = borrower => {
    const borrowerLoans = loans.filter(
      loan => loan.borrower_id === borrower.id
    )

    return borrowerLoans.reduce((sum, loan) => {
      const paid = repayments
        .filter(p => p.loan_id === loan.id)
        .reduce((total, p) => total + Number(p.amount || 0), 0)

      return sum + Math.max(0, Number(loan.amount) - paid)
    }, 0)
  }

  return getRemaining(b) - getRemaining(a)
}).map(b => {
    const borrowerLoans = loans.filter(
      loan => loan.borrower_id === b.id
    )

    const remaining = borrowerLoans.reduce(
      (sum, loan) => {
        const loanPaid = repayments
          .filter(p => p.loan_id === loan.id)
          .reduce((total, p) => total + Number(p.amount || 0), 0)

        return sum + Math.max(0, Number(loan.amount) - loanPaid)
      }, 0
    )

    return (
      <div className="borrower-card" key={b.id}
        onClick={() => setSelectedBorrower(b)}
        style={{ cursor: 'pointer', textAlign: 'center' }}>

        {b.photo_path ? (
          <img
            src={borrowerPhotoUrls[b.id]}
            alt={b.name}
            className="borrower-photo"
          />
        ) : (
          <div className="borrower-photo-placeholder">👤</div>
        )}

        <h3>{b.name}</h3>
        <p>{b.phone || 'ဖုန်းနံပါတ် မရှိပါ'}</p>
        <strong>ကျန်ငွေ RM {remaining.toLocaleString()}</strong>
        <p>အသေးစိတ်ကြည့်ရန် →</p>
      </div>
    )
  })}
</div>
)}

</>
    )
  )}
</section>
</main>
</div>
  )
}

export default App