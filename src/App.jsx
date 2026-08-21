import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import { DataProvider } from './context/DataContext'
import Layout from './components/Layout'
import Logo from './components/Logo'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Produtos from './pages/Produtos'
import Estoque from './pages/Estoque'
import Financeiro from './pages/Financeiro'
import Vendas from './pages/Vendas'
import Anuncios from './pages/Anuncios'
import Lembretes from './pages/Lembretes'
import Comparador from './pages/Comparador'
import Calculadora from './pages/Calculadora'

function Splash() {
  return (
    <div className="login">
      <div style={{ opacity: .6, animation: 'fade .4s ease' }}><Logo size={24} /></div>
    </div>
  )
}

export default function App() {
  const { user, carregando } = useAuth()

  if (carregando) return <Splash />
  if (!user) return <Login />

  return (
    <DataProvider>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="/produtos" element={<Produtos />} />
          <Route path="/estoque" element={<Estoque />} />
          <Route path="/financeiro" element={<Financeiro />} />
          <Route path="/vendas" element={<Vendas />} />
          <Route path="/anuncios" element={<Anuncios />} />
          <Route path="/lembretes" element={<Lembretes />} />
          <Route path="/comparador" element={<Comparador />} />
          <Route path="/calculadora" element={<Calculadora />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </DataProvider>
  )
}
