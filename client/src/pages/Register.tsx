import { useState, FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import vkLogo from '../assets/vk-logo.svg';


export default function Register() {
  const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [displayName, setDisplayName] = useState('');
  const [error, setError] = useState(''); const [loading, setLoading] = useState(false);
  const { register } = useAuth(); const navigate = useNavigate();

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault(); setError(''); setLoading(true);
    try { await register(email, password, displayName); navigate('/'); }
    catch (err: any) { setError(err.response?.data?.error || 'Ошибка регистрации'); } finally { setLoading(false); }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-96 h-96 bg-primary/5 rounded-full blur-3xl" />
        <div className="absolute -bottom-40 -left-40 w-96 h-96 bg-primary/5 rounded-full blur-3xl" />
      </div>
      <div className="w-full max-w-md relative">
        <div className="text-center mb-8">
          <div className="flex items-center justify-center gap-3">
            <img src={vkLogo} alt="VK Logo" className="w-10 h-10 rounded-xl" />
            <h1 className="text-3xl font-extrabold tracking-tight text-text">VK Квизы</h1>
          </div> 
          <p className="text-text-secondary mt-2">Создайте аккаунт</p>
        </div>
        <form onSubmit={handleSubmit} className="bg-white rounded-2xl shadow-sm border border-border-c p-8 space-y-5">
          {error && <div className="bg-error/10 text-error text-sm px-4 py-3 rounded-lg">{error}</div>}
          <div>
            <label className="block text-sm font-medium text-text mb-1.5">Имя</label>
            <input type="text" required minLength={2} value={displayName} onChange={(e) => setDisplayName(e.target.value)} className="w-full px-4 py-2.5 rounded-lg border border-border-c bg-bg text-text placeholder:text-text-secondary/50 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-colors" placeholder="Как вас называть?" />
          </div>
          <div>
            <label className="block text-sm font-medium text-text mb-1.5">Email</label>
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="w-full px-4 py-2.5 rounded-lg border border-border-c bg-bg text-text placeholder:text-text-secondary/50 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-colors" placeholder="you@example.com" />
          </div>
          <div>
            <label className="block text-sm font-medium text-text mb-1.5">Пароль</label>
            <input type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} className="w-full px-4 py-2.5 rounded-lg border border-border-c bg-bg text-text placeholder:text-text-secondary/50 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-colors" placeholder="Минимум 6 символов" />
          </div>
          <button type="submit" disabled={loading} className="w-full bg-primary hover:bg-primary-hover text-white font-semibold py-2.5 px-4 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed">{loading ? 'Регистрация...' : 'Зарегистрироваться'}</button>
          <p className="text-center text-sm text-text-secondary">Уже есть аккаунт? <Link to="/login" className="text-primary font-medium hover:underline">Войти</Link></p>
        </form>
      </div>
    </div>
  );
}
