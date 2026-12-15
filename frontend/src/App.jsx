import { Navigate, Route, Routes } from 'react-router-dom'
import AppLayout from './components/AppLayout'
import ProtectedRoute from './components/ProtectedRoute'
import PublicOnlyRoute from './components/PublicOnlyRoute'
import Cleaning from './pages/Cleaning'
import Dashboard from './pages/Dashboard'
import Datasets from './pages/Datasets'
import Login from './pages/Login'
import Pipelines from './pages/Pipelines'
import Quality from './pages/Quality'
import Reports from './pages/Reports'
import Signup from './pages/Signup'
import Visualize from './pages/Visualize'

export default function App() {
  return (
    <Routes>
      <Route element={<PublicOnlyRoute />}>
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/datasets" element={<Datasets />} />
          <Route path="/quality/:datasetId?" element={<Quality />} />
          <Route path="/cleaning/:datasetId?" element={<Cleaning />} />
          <Route path="/visualize/:datasetId?" element={<Visualize />} />
          <Route path="/pipelines" element={<Pipelines />} />
          <Route path="/reports" element={<Reports />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  )
}