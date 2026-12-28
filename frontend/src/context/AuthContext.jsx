import React, { createContext, useState, useEffect, useContext, useRef } from 'react'
import axios from 'axios'

const AuthContext = createContext(null)

// Create a configured Axios instance
// In production, VITE_API_URL should be set to your backend domain (e.g., https://your-backend.onrender.com)
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '', // Falls back to relative path (Vite proxy) in local dev
})

export const AuthProvider = ({ children }) => {
  const [token, setToken] = useState(() => localStorage.getItem('token'))
  const [user, setUser] = useState(() => {
    try {
      const savedUser = localStorage.getItem('user')
      return savedUser ? JSON.parse(savedUser) : null
    } catch {
      return null
    }
  })
  // Avoid firing a redundant /api/auth/me right after login() already populated user
  const skipNextProfileFetchRef = useRef(false)
  // Unblock initial loading instantly if we already have a stored token
  const [loading, setLoading] = useState(false)

  // Configure Request Interceptors for Axios
  useEffect(() => {
    const interceptor = api.interceptors.request.use(
      (config) => {
        if (token) {
          config.headers.Authorization = `Bearer ${token}`
        }
        return config;
      },
      (error) => Promise.reject(error)
    )

    return () => {
      api.interceptors.request.eject(interceptor)
    }
  }, [token])

  // Verify/refresh user profile asynchronously in background without blocking app render
  useEffect(() => {
    if (skipNextProfileFetchRef.current) {
      skipNextProfileFetchRef.current = false
      return
    }
    const initAuth = async () => {
      if (token) {
        try {
          const response = await api.get('/api/auth/me')
          setUser(response.data)
          localStorage.setItem('user', JSON.stringify(response.data))
        } catch (error) {
          console.error("Session restoration background check:", error)
          // Only log out if the server explicitly returned 401 Unauthorized (invalid/expired token).
          // Network connection delays or temporary server issues preserve the stored token.
          if (error.response?.status === 401) {
            logout()
          }
        }
      }
      setLoading(false)
    }
    initAuth()
  }, [token])

  const getErrorMessage = (error, defaultMsg) => {
    const detail = error.response?.data?.detail;
    if (typeof detail === 'string') return detail;
    if (Array.isArray(detail)) return detail.map(e => e.msg || JSON.stringify(e)).join(', ');
    return defaultMsg;
  }

  const signup = async (email, password) => {
    try {
      await api.post('/api/auth/signup', { email, password })
      // Auto login after successful signup
      return await login(email, password)
    } catch (error) {
      throw new Error(getErrorMessage(error, "Registration failed. Try again."))
    }
  }

  const login = async (email, password) => {
    try {
      const response = await api.post('/api/auth/login', { email, password })

      const { access_token, user: returnedUser } = response.data
      localStorage.setItem('token', access_token)
      sessionStorage.setItem('just_logged_in', 'true')

      // Prefer the user returned directly by /login to skip the extra /api/auth/me round-trip
      let profile = returnedUser
      if (!profile) {
        const userProfile = await api.get('/api/auth/me', {
          headers: {
            Authorization: `Bearer ${access_token}`
          }
        })
        profile = userProfile.data
      }

      skipNextProfileFetchRef.current = true
      localStorage.setItem('user', JSON.stringify(profile))
      setToken(access_token)
      setUser(profile)
      return profile
    } catch (error) {
      throw new Error(getErrorMessage(error, "Invalid login credentials."))
    }
  }

  const logout = () => {
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    localStorage.removeItem('cached_sessions')
    setToken(null)
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{ user, token, loading, signup, login, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
