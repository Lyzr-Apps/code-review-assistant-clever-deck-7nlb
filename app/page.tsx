'use client'

import React, { useState, useCallback, useRef } from 'react'
import { callAIAgent, AIAgentResponse } from '@/lib/aiAgent'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import {
  FiCode,
  FiGitPullRequest,
  FiShield,
  FiZap,
  FiAlertTriangle,
  FiChevronDown,
  FiChevronUp,
  FiFilter,
  FiClock,
  FiSearch,
  FiCheck,
  FiX,
  FiRefreshCw,
  FiCopy,
  FiFileText,
} from 'react-icons/fi'
import { HiOutlineSparkles } from 'react-icons/hi2'
import { VscCode } from 'react-icons/vsc'

// ---- Constants ----
const AGENT_ID = '699a2198738daf1ab82e84c0'

// ---- Interfaces ----
interface ReviewSummary {
  total_issues: number
  critical: number
  high: number
  medium: number
  low: number
  info: number
  overall_quality_score: number
  review_summary: string
}

interface ReviewFinding {
  id: number
  severity: string
  category: string
  file: string
  line: string
  title: string
  description: string
  suggestion: string
  code_snippet: string
}

interface CodeReviewResult {
  summary: ReviewSummary
  findings: ReviewFinding[]
}

interface ReviewHistoryItem {
  id: string
  timestamp: string
  language: string
  totalIssues: number
  qualityScore: number
  result: CodeReviewResult
  codeSnippet: string
}

// ---- Sample Data ----
const SAMPLE_RESULT: CodeReviewResult = {
  summary: {
    total_issues: 7,
    critical: 1,
    high: 2,
    medium: 2,
    low: 1,
    info: 1,
    overall_quality_score: 62,
    review_summary:
      'The code has several areas that need attention. A critical SQL injection vulnerability was found in the user authentication module. There are also performance concerns with unoptimized database queries and missing indexes. Code quality can be improved by reducing function complexity and adding proper error handling. Overall, the code is functional but requires security hardening and performance optimization before production deployment.',
  },
  findings: [
    {
      id: 1,
      severity: 'critical',
      category: 'security',
      file: 'src/auth/login.ts',
      line: '42-48',
      title: 'SQL Injection Vulnerability in Login Query',
      description:
        'User input is directly concatenated into the SQL query string without parameterization or sanitization. This allows an attacker to inject arbitrary SQL commands.',
      suggestion:
        'Use parameterized queries or an ORM with built-in escaping. Replace string concatenation with prepared statements.',
      code_snippet:
        'const query = `SELECT * FROM users WHERE username = \'${username}\' AND password = \'${password}\'`;',
    },
    {
      id: 2,
      severity: 'high',
      category: 'performance',
      file: 'src/api/users.ts',
      line: '15-30',
      title: 'N+1 Query Problem in User List Endpoint',
      description:
        'The endpoint fetches all users, then loops through each user to fetch their roles individually, causing N+1 database queries.',
      suggestion:
        'Use a JOIN query or eager loading to fetch users and their roles in a single query. Consider using .include() or .populate() depending on your ORM.',
      code_snippet:
        'const users = await db.users.findAll();\nfor (const user of users) {\n  user.roles = await db.roles.findByUserId(user.id);\n}',
    },
    {
      id: 3,
      severity: 'high',
      category: 'security',
      file: 'src/middleware/cors.ts',
      line: '8',
      title: 'Overly Permissive CORS Configuration',
      description:
        'CORS is configured to allow all origins (*), which exposes the API to cross-origin requests from any domain. This can be exploited for CSRF attacks.',
      suggestion:
        'Restrict CORS to specific trusted domains. Use an allowlist of origins instead of the wildcard.',
      code_snippet: "app.use(cors({ origin: '*' }));",
    },
    {
      id: 4,
      severity: 'medium',
      category: 'quality',
      file: 'src/services/dataProcessor.ts',
      line: '55-120',
      title: 'Function Exceeds Recommended Complexity',
      description:
        'The processData function has a cyclomatic complexity of 15, well above the recommended maximum of 10. It contains deeply nested conditionals that make it hard to test and maintain.',
      suggestion:
        'Break this function into smaller, focused helper functions. Extract conditional branches into separate methods with descriptive names.',
      code_snippet:
        'function processData(input: any) {\n  if (input.type === "A") {\n    if (input.subType === "A1") {\n      // ... 20 lines\n    } else if (input.subType === "A2") {\n      // ... 15 lines\n    }\n  } else if (input.type === "B") {\n    // ... 30 lines\n  }\n}',
    },
    {
      id: 5,
      severity: 'medium',
      category: 'best-practice',
      file: 'src/utils/helpers.ts',
      line: '10-25',
      title: 'Missing Error Handling in Async Functions',
      description:
        'Several async functions lack try-catch blocks or .catch() handlers. Unhandled promise rejections will crash the application in newer Node.js versions.',
      suggestion:
        'Wrap async operations in try-catch blocks and handle errors appropriately. Consider a global error handler middleware for Express routes.',
      code_snippet:
        'async function fetchUserData(id: string) {\n  const response = await fetch(`/api/users/${id}`);\n  const data = await response.json();\n  return data;\n}',
    },
    {
      id: 6,
      severity: 'low',
      category: 'style',
      file: 'src/models/User.ts',
      line: '3',
      title: 'Inconsistent Naming Convention',
      description:
        'The variable "user_name" uses snake_case while the rest of the codebase follows camelCase convention. Inconsistent naming reduces readability.',
      suggestion:
        'Rename "user_name" to "userName" to match the camelCase convention used throughout the project.',
      code_snippet: 'const user_name: string = userData.name;',
    },
    {
      id: 7,
      severity: 'info',
      category: 'quality',
      file: 'src/config/database.ts',
      line: '1-5',
      title: 'Consider Using Environment Variables for Configuration',
      description:
        'Database connection details are partially hardcoded. While the host is from an environment variable, the port and pool size use magic numbers.',
      suggestion:
        'Move all configuration values to environment variables with sensible defaults. Document required env vars in a .env.example file.',
      code_snippet:
        "const dbConfig = {\n  host: process.env.DB_HOST,\n  port: 5432,\n  poolSize: 10,\n};",
    },
  ],
}

const SAMPLE_CODE = `// Example: User Authentication Module
import express from 'express';
import cors from 'cors';
import db from './database';

app.use(cors({ origin: '*' }));

async function loginUser(username: string, password: string) {
  const query = \`SELECT * FROM users WHERE username = '\${username}' AND password = '\${password}'\`;
  const result = await db.query(query);
  return result.rows[0];
}

async function fetchUserData(id: string) {
  const response = await fetch(\`/api/users/\${id}\`);
  const data = await response.json();
  return data;
}

const users = await db.users.findAll();
for (const user of users) {
  user.roles = await db.roles.findByUserId(user.id);
}`

const LANGUAGES = [
  'JavaScript',
  'TypeScript',
  'Python',
  'Go',
  'Rust',
  'Java',
  'C++',
  'C#',
  'Ruby',
  'PHP',
  'Swift',
  'Kotlin',
  'Scala',
  'Shell',
  'SQL',
  'Other',
]

// ---- Helpers ----
const SEVERITY_CONFIG: Record<string, { color: string; bg: string; border: string; text: string }> = {
  critical: { color: 'text-red-400', bg: 'bg-red-500/15', border: 'border-red-500/30', text: 'Critical' },
  high: { color: 'text-orange-400', bg: 'bg-orange-500/15', border: 'border-orange-500/30', text: 'High' },
  medium: { color: 'text-amber-400', bg: 'bg-amber-500/15', border: 'border-amber-500/30', text: 'Medium' },
  low: { color: 'text-blue-400', bg: 'bg-blue-500/15', border: 'border-blue-500/30', text: 'Low' },
  info: { color: 'text-slate-400', bg: 'bg-slate-500/15', border: 'border-slate-500/30', text: 'Info' },
}

const CATEGORY_CONFIG: Record<string, { color: string; bg: string; icon: React.ReactNode; text: string }> = {
  security: { color: 'text-red-400', bg: 'bg-red-500/10', icon: <FiShield className="w-3 h-3" />, text: 'Security' },
  performance: { color: 'text-purple-400', bg: 'bg-purple-500/10', icon: <FiZap className="w-3 h-3" />, text: 'Performance' },
  quality: { color: 'text-blue-400', bg: 'bg-blue-500/10', icon: <FiCode className="w-3 h-3" />, text: 'Quality' },
  style: { color: 'text-emerald-400', bg: 'bg-emerald-500/10', icon: <FiFileText className="w-3 h-3" />, text: 'Style' },
  'best-practice': { color: 'text-cyan-400', bg: 'bg-cyan-500/10', icon: <FiCheck className="w-3 h-3" />, text: 'Best Practice' },
}

function getSeverityConfig(severity: string) {
  return SEVERITY_CONFIG[severity?.toLowerCase()] ?? SEVERITY_CONFIG.info
}

function getCategoryConfig(category: string) {
  return CATEGORY_CONFIG[category?.toLowerCase()] ?? CATEGORY_CONFIG.quality
}

function getScoreColor(score: number): string {
  if (score >= 80) return 'text-emerald-400'
  if (score >= 50) return 'text-amber-400'
  return 'text-red-400'
}

function getScoreRingColor(score: number): string {
  if (score >= 80) return 'stroke-emerald-400'
  if (score >= 50) return 'stroke-amber-400'
  return 'stroke-red-400'
}

function getScoreLabel(score: number): string {
  if (score >= 90) return 'Excellent'
  if (score >= 80) return 'Good'
  if (score >= 60) return 'Fair'
  if (score >= 40) return 'Needs Work'
  return 'Poor'
}

function parseAgentResponse(result: AIAgentResponse): CodeReviewResult | null {
  if (!result.success) return null

  let data = result.response?.result

  if (typeof data === 'string') {
    try {
      data = JSON.parse(data)
    } catch {
      return null
    }
  }

  if (data && typeof data === 'object' && 'summary' in data && 'findings' in data) {
    return data as CodeReviewResult
  }

  if (data && typeof data === 'object') {
    for (const key of ['result', 'data', 'response', 'output']) {
      const nested = (data as any)[key]
      if (nested && typeof nested === 'object' && 'summary' in nested && 'findings' in nested) {
        return nested as CodeReviewResult
      }
    }
  }

  return null
}

// ---- Render markdown ----
function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return (
            <h4 key={i} className="font-semibold text-sm mt-3 mb-1 text-slate-200">
              {line.slice(4)}
            </h4>
          )
        if (line.startsWith('## '))
          return (
            <h3 key={i} className="font-semibold text-base mt-3 mb-1 text-slate-200">
              {line.slice(3)}
            </h3>
          )
        if (line.startsWith('# '))
          return (
            <h2 key={i} className="font-bold text-lg mt-4 mb-2 text-white">
              {line.slice(2)}
            </h2>
          )
        if (line.startsWith('- ') || line.startsWith('* '))
          return (
            <li key={i} className="ml-4 list-disc text-sm text-slate-300">
              {formatInline(line.slice(2))}
            </li>
          )
        if (/^\d+\.\s/.test(line))
          return (
            <li key={i} className="ml-4 list-decimal text-sm text-slate-300">
              {formatInline(line.replace(/^\d+\.\s/, ''))}
            </li>
          )
        if (!line.trim()) return <div key={i} className="h-1" />
        return (
          <p key={i} className="text-sm text-slate-300">
            {formatInline(line)}
          </p>
        )
      })}
    </div>
  )
}

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="font-semibold text-slate-200">
        {part}
      </strong>
    ) : (
      part
    )
  )
}

// ---- Quality Score Circle ----
function QualityScoreCircle({ score }: { score: number }) {
  const safeScore = Math.max(0, Math.min(100, score ?? 0))
  const circumference = 2 * Math.PI * 54
  const strokeDashoffset = circumference - (safeScore / 100) * circumference

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative w-32 h-32">
        <svg className="w-32 h-32 -rotate-90" viewBox="0 0 120 120">
          <circle cx="60" cy="60" r="54" fill="none" stroke="currentColor" strokeWidth="8" className="text-slate-800" />
          <circle
            cx="60"
            cy="60"
            r="54"
            fill="none"
            strokeWidth="8"
            strokeLinecap="round"
            className={getScoreRingColor(safeScore)}
            style={{
              strokeDasharray: `${circumference}`,
              strokeDashoffset: `${strokeDashoffset}`,
              transition: 'stroke-dashoffset 1s ease-in-out',
            }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className={`text-3xl font-bold ${getScoreColor(safeScore)}`}>{safeScore}</span>
          <span className="text-[10px] text-slate-500 uppercase tracking-wider">/ 100</span>
        </div>
      </div>
      <span className={`text-xs font-medium ${getScoreColor(safeScore)}`}>{getScoreLabel(safeScore)}</span>
    </div>
  )
}

// ---- Severity Stat Card ----
function SeverityStatCard({
  label,
  count,
  severity,
}: {
  label: string
  count: number
  severity: string
}) {
  const config = getSeverityConfig(severity)
  return (
    <div className={`rounded-xl border ${config.border} ${config.bg} p-3 flex flex-col items-center gap-1 min-w-[80px] transition-all duration-200 hover:scale-105`}>
      <span className={`text-2xl font-bold ${config.color}`}>{count ?? 0}</span>
      <span className={`text-[11px] font-medium uppercase tracking-wider ${config.color} opacity-80`}>{label}</span>
    </div>
  )
}

// ---- Finding Card ----
function FindingCard({ finding }: { finding: ReviewFinding }) {
  const [expanded, setExpanded] = useState(false)
  const sevConfig = getSeverityConfig(finding?.severity ?? '')
  const catConfig = getCategoryConfig(finding?.category ?? '')
  const [copied, setCopied] = useState(false)

  const handleCopy = useCallback(async () => {
    if (finding?.code_snippet) {
      try {
        await navigator.clipboard.writeText(finding.code_snippet)
        setCopied(true)
        setTimeout(() => setCopied(false), 2000)
      } catch {
        // ignore
      }
    }
  }, [finding?.code_snippet])

  return (
    <Card className="bg-slate-900/80 border-slate-700/50 overflow-hidden transition-all duration-300 hover:border-slate-600/70">
      <button
        className="w-full text-left p-4 flex items-start gap-3 cursor-pointer"
        onClick={() => setExpanded(!expanded)}
        type="button"
      >
        <div className="flex-shrink-0 mt-0.5">
          <Badge className={`${sevConfig.bg} ${sevConfig.color} border ${sevConfig.border} text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5`}>
            {sevConfig.text}
          </Badge>
        </div>
        <div className="flex-1 min-w-0">
          <h4 className="text-sm font-semibold text-slate-200 leading-tight">{finding?.title ?? 'Untitled Finding'}</h4>
          <div className="flex items-center gap-3 mt-1.5 flex-wrap">
            <span className={`inline-flex items-center gap-1 text-[11px] ${catConfig.color}`}>
              {catConfig.icon}
              {catConfig.text}
            </span>
            <span className="text-[11px] text-slate-500 flex items-center gap-1">
              <FiFileText className="w-3 h-3" />
              {finding?.file ?? 'unknown'}
            </span>
            {finding?.line && (
              <span className="text-[11px] text-slate-500">
                Line {finding.line}
              </span>
            )}
          </div>
        </div>
        <div className="flex-shrink-0 text-slate-500 mt-1">
          {expanded ? <FiChevronUp className="w-4 h-4" /> : <FiChevronDown className="w-4 h-4" />}
        </div>
      </button>

      {expanded && (
        <div className="px-4 pb-4 space-y-3 animate-in slide-in-from-top-2">
          <Separator className="bg-slate-800" />

          <div>
            <h5 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">Description</h5>
            <p className="text-sm text-slate-300 leading-relaxed">{finding?.description ?? ''}</p>
          </div>

          {finding?.suggestion && (
            <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/20 p-3">
              <div className="flex items-center gap-1.5 mb-1">
                <HiOutlineSparkles className="w-3.5 h-3.5 text-emerald-400" />
                <h5 className="text-xs font-semibold text-emerald-400 uppercase tracking-wider">Suggestion</h5>
              </div>
              <p className="text-sm text-emerald-200/90 leading-relaxed">{finding.suggestion}</p>
            </div>
          )}

          {finding?.code_snippet && (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <h5 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Code</h5>
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    handleCopy()
                  }}
                  className="flex items-center gap-1 text-[11px] text-slate-500 hover:text-slate-300 transition-colors"
                  type="button"
                >
                  {copied ? <FiCheck className="w-3 h-3 text-emerald-400" /> : <FiCopy className="w-3 h-3" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>
              <div className="rounded-lg bg-slate-950 border border-slate-800 p-3 overflow-x-auto">
                <pre className="text-xs text-slate-300 font-mono whitespace-pre-wrap break-all leading-relaxed">
                  {finding.code_snippet}
                </pre>
              </div>
            </div>
          )}
        </div>
      )}
    </Card>
  )
}

// ---- Distribution Bar ----
function DistributionBar({
  items,
}: {
  items: { label: string; value: number; colorClass: string }[]
}) {
  const total = items.reduce((s, i) => s + i.value, 0)
  if (total === 0) return <p className="text-xs text-slate-500 text-center py-2">No issues</p>

  return (
    <div className="space-y-2">
      {items.map((item) => {
        const pct = total > 0 ? (item.value / total) * 100 : 0
        return (
          <div key={item.label} className="flex items-center gap-2">
            <span className="text-[11px] text-slate-400 w-20 text-right truncate">{item.label}</span>
            <div className="flex-1 h-2 bg-slate-800 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full ${item.colorClass} transition-all duration-700`}
                style={{ width: `${pct}%` }}
              />
            </div>
            <span className="text-[11px] text-slate-500 w-6 text-right">{item.value}</span>
          </div>
        )
      })}
    </div>
  )
}

// ---- Loading Skeleton ----
function LoadingSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="text-center py-8">
        <div className="inline-flex items-center gap-3 bg-slate-800/50 rounded-full px-6 py-3 mb-4">
          <FiRefreshCw className="w-5 h-5 text-emerald-400 animate-spin" />
          <span className="text-sm text-slate-300">Analyzing your code...</span>
        </div>
        <p className="text-xs text-slate-500">This may take a moment for large codebases</p>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-20 rounded-xl bg-slate-800/50" />
        ))}
      </div>
      <Skeleton className="h-32 rounded-xl bg-slate-800/50" />
      <div className="space-y-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-20 rounded-xl bg-slate-800/50" />
        ))}
      </div>
    </div>
  )
}

// ---- ErrorBoundary ----
class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-slate-950 text-white">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-slate-400 mb-4 text-sm">{this.state.error}</p>
            <button
              onClick={() => this.setState({ hasError: false, error: '' })}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-sm transition-colors"
            >
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ============================================================
// Main Page
// ============================================================
export default function Page() {
  // ---- State ----
  const [code, setCode] = useState('')
  const [language, setLanguage] = useState('TypeScript')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [reviewResult, setReviewResult] = useState<CodeReviewResult | null>(null)
  const [history, setHistory] = useState<ReviewHistoryItem[]>([])
  const [severityFilter, setSeverityFilter] = useState('all')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [showSampleData, setShowSampleData] = useState(false)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const resultsRef = useRef<HTMLDivElement>(null)

  // ---- Derived Data ----
  const displayResult = showSampleData && !reviewResult ? SAMPLE_RESULT : reviewResult
  const displayCode = showSampleData && !code ? SAMPLE_CODE : code

  const findings = Array.isArray(displayResult?.findings) ? displayResult.findings : []
  const filteredFindings = findings.filter((f) => {
    const sevMatch = severityFilter === 'all' || f?.severity?.toLowerCase() === severityFilter
    const catMatch = categoryFilter === 'all' || f?.category?.toLowerCase() === categoryFilter
    return sevMatch && catMatch
  })

  // ---- Handlers ----
  const handleAnalyze = useCallback(async () => {
    const codeToAnalyze = code.trim()
    if (!codeToAnalyze) {
      setError('Please paste some code to analyze.')
      return
    }

    setLoading(true)
    setError(null)
    setReviewResult(null)
    setActiveAgentId(AGENT_ID)
    setSeverityFilter('all')
    setCategoryFilter('all')

    try {
      const message = `Language: ${language}\n\nCode:\n${codeToAnalyze}`
      const result = await callAIAgent(message, AGENT_ID)

      const parsed = parseAgentResponse(result)

      if (parsed) {
        setReviewResult(parsed)
        const newItem: ReviewHistoryItem = {
          id: `review-${Date.now()}`,
          timestamp: new Date().toISOString(),
          language,
          totalIssues: parsed.summary?.total_issues ?? 0,
          qualityScore: parsed.summary?.overall_quality_score ?? 0,
          result: parsed,
          codeSnippet: codeToAnalyze.slice(0, 80),
        }
        setHistory((prev) => [newItem, ...prev].slice(0, 5))

        setTimeout(() => {
          resultsRef.current?.scrollIntoView({ behavior: 'smooth' })
        }, 200)
      } else {
        setError(result?.error ?? result?.response?.message ?? 'Failed to parse the review response. Please try again.')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An unexpected error occurred.')
    } finally {
      setLoading(false)
      setActiveAgentId(null)
    }
  }, [code, language])

  const handleLoadHistory = useCallback((item: ReviewHistoryItem) => {
    setReviewResult(item.result)
    setSeverityFilter('all')
    setCategoryFilter('all')
    setTimeout(() => {
      resultsRef.current?.scrollIntoView({ behavior: 'smooth' })
    }, 200)
  }, [])

  const handleClearResults = useCallback(() => {
    setReviewResult(null)
    setError(null)
    setSeverityFilter('all')
    setCategoryFilter('all')
  }, [])

  // ---- Severity & category distribution data ----
  const severityDistribution = [
    { label: 'Critical', value: displayResult?.summary?.critical ?? 0, colorClass: 'bg-red-500' },
    { label: 'High', value: displayResult?.summary?.high ?? 0, colorClass: 'bg-orange-500' },
    { label: 'Medium', value: displayResult?.summary?.medium ?? 0, colorClass: 'bg-amber-500' },
    { label: 'Low', value: displayResult?.summary?.low ?? 0, colorClass: 'bg-blue-500' },
    { label: 'Info', value: displayResult?.summary?.info ?? 0, colorClass: 'bg-slate-500' },
  ]

  const categoryCounts: Record<string, number> = {}
  findings.forEach((f) => {
    const cat = f?.category?.toLowerCase() ?? 'unknown'
    categoryCounts[cat] = (categoryCounts[cat] ?? 0) + 1
  })
  const categoryDistribution = Object.entries(categoryCounts).map(([key, value]) => ({
    label: getCategoryConfig(key).text,
    value,
    colorClass:
      key === 'security'
        ? 'bg-red-500'
        : key === 'performance'
          ? 'bg-purple-500'
          : key === 'quality'
            ? 'bg-blue-500'
            : key === 'style'
              ? 'bg-emerald-500'
              : 'bg-cyan-500',
  }))

  // ---- Render ----
  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-slate-950 text-white">
        {/* ---- Header ---- */}
        <header className="border-b border-slate-800/60 bg-slate-950/90 backdrop-blur-sm sticky top-0 z-40">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-cyan-600 flex items-center justify-center shadow-lg shadow-emerald-500/20">
                <FiGitPullRequest className="w-5 h-5 text-white" />
              </div>
              <div>
                <h1 className="text-lg font-bold tracking-tight">Code Review Assistant</h1>
                <p className="text-[11px] text-slate-500 hidden sm:block">AI-powered code analysis for quality, security & performance</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <Label htmlFor="sample-toggle" className="text-xs text-slate-400 cursor-pointer">
                  Sample Data
                </Label>
                <Switch
                  id="sample-toggle"
                  checked={showSampleData}
                  onCheckedChange={(checked) => {
                    setShowSampleData(checked)
                    if (!checked && !reviewResult) {
                      setCode('')
                    }
                  }}
                />
              </div>
            </div>
          </div>
        </header>

        <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
          {/* ---- Code Input Section ---- */}
          <Card className="bg-slate-900/60 border-slate-800/60">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <CardTitle className="text-base font-semibold text-slate-200 flex items-center gap-2">
                  <VscCode className="w-4 h-4 text-emerald-400" />
                  Paste Your Code
                </CardTitle>
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-2">
                    <label className="text-xs text-slate-500" htmlFor="lang-select">Language:</label>
                    <select
                      id="lang-select"
                      value={language}
                      onChange={(e) => setLanguage(e.target.value)}
                      className="bg-slate-800 border border-slate-700 rounded-lg text-xs text-slate-300 px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-emerald-500/50 appearance-none cursor-pointer"
                    >
                      {LANGUAGES.map((lang) => (
                        <option key={lang} value={lang}>
                          {lang}
                        </option>
                      ))}
                    </select>
                  </div>
                  <span className="text-[11px] text-slate-600">{(displayCode ?? '').length.toLocaleString()} chars</span>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="relative">
                <textarea
                  value={displayCode}
                  onChange={(e) => {
                    setCode(e.target.value)
                    if (error) setError(null)
                  }}
                  placeholder={`// Paste your code, pull request diff, or code snippet here...\n// The AI will analyze it for security, performance, quality, and style issues.\n\nfunction example() {\n  // Your code goes here...\n}`}
                  className="w-full h-56 sm:h-64 bg-slate-950 border border-slate-800 rounded-xl p-4 text-sm font-mono text-slate-300 placeholder:text-slate-600 resize-none focus:outline-none focus:ring-1 focus:ring-emerald-500/40 focus:border-emerald-500/40 transition-all"
                  spellCheck={false}
                />
              </div>

              {error && (
                <div className="flex items-center gap-2 p-3 bg-red-500/10 border border-red-500/20 rounded-lg">
                  <FiAlertTriangle className="w-4 h-4 text-red-400 flex-shrink-0" />
                  <p className="text-sm text-red-300">{error}</p>
                  <button
                    onClick={() => setError(null)}
                    className="ml-auto text-red-400 hover:text-red-300 transition-colors"
                    type="button"
                  >
                    <FiX className="w-4 h-4" />
                  </button>
                </div>
              )}

              <div className="flex items-center gap-3">
                <Button
                  onClick={handleAnalyze}
                  disabled={loading || (!code.trim() && !showSampleData)}
                  className="bg-emerald-600 hover:bg-emerald-500 text-white px-6 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {loading ? (
                    <>
                      <FiRefreshCw className="w-4 h-4 mr-2 animate-spin" />
                      Analyzing...
                    </>
                  ) : (
                    <>
                      <HiOutlineSparkles className="w-4 h-4 mr-2" />
                      Analyze Code
                    </>
                  )}
                </Button>
                {displayResult && (
                  <Button
                    variant="outline"
                    onClick={handleClearResults}
                    className="border-slate-700 text-slate-400 hover:text-slate-200 hover:bg-slate-800"
                  >
                    <FiX className="w-4 h-4 mr-1" />
                    Clear
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>

          {/* ---- Loading State ---- */}
          {loading && <LoadingSkeleton />}

          {/* ---- Results Dashboard ---- */}
          {displayResult && !loading && (
            <div ref={resultsRef} className="space-y-6">
              {/* Summary Stats Row */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3">
                <Card className="bg-slate-900/60 border-slate-800/60 p-3 flex flex-col items-center justify-center col-span-2 sm:col-span-1">
                  <span className="text-xs text-slate-500 uppercase tracking-wider mb-1">Total</span>
                  <span className="text-3xl font-bold text-white">{displayResult.summary?.total_issues ?? 0}</span>
                  <span className="text-[10px] text-slate-500">issues found</span>
                </Card>
                <SeverityStatCard label="Critical" count={displayResult.summary?.critical ?? 0} severity="critical" />
                <SeverityStatCard label="High" count={displayResult.summary?.high ?? 0} severity="high" />
                <SeverityStatCard label="Medium" count={displayResult.summary?.medium ?? 0} severity="medium" />
                <SeverityStatCard label="Low" count={displayResult.summary?.low ?? 0} severity="low" />
                <SeverityStatCard label="Info" count={displayResult.summary?.info ?? 0} severity="info" />
                <Card className="bg-slate-900/60 border-slate-800/60 p-3 flex items-center justify-center col-span-2 sm:col-span-3 lg:col-span-1">
                  <QualityScoreCircle score={displayResult.summary?.overall_quality_score ?? 0} />
                </Card>
              </div>

              {/* Main Content Area: Findings + Sidebar */}
              <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
                {/* Findings Column */}
                <div className="lg:col-span-3 space-y-4">
                  {/* Review Summary */}
                  {displayResult.summary?.review_summary && (
                    <Card className="bg-slate-900/60 border-slate-800/60">
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-semibold text-slate-300 flex items-center gap-2">
                          <FiSearch className="w-4 h-4 text-emerald-400" />
                          Review Summary
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        {renderMarkdown(displayResult.summary.review_summary)}
                      </CardContent>
                    </Card>
                  )}

                  {/* Filters */}
                  <div className="flex flex-wrap items-center gap-2">
                    <FiFilter className="w-4 h-4 text-slate-500" />
                    <span className="text-xs text-slate-500 mr-1">Severity:</span>
                    {['all', 'critical', 'high', 'medium', 'low', 'info'].map((sev) => {
                      const isActive = severityFilter === sev
                      const config = sev !== 'all' ? getSeverityConfig(sev) : null
                      return (
                        <button
                          key={sev}
                          onClick={() => setSeverityFilter(sev)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-all border ${isActive ? (config ? `${config.bg} ${config.color} ${config.border}` : 'bg-slate-700 text-white border-slate-600') : 'bg-slate-900/40 text-slate-500 border-slate-800 hover:border-slate-700 hover:text-slate-400'}`}
                          type="button"
                        >
                          {sev === 'all' ? 'All' : getSeverityConfig(sev).text}
                        </button>
                      )
                    })}

                    <Separator orientation="vertical" className="h-5 bg-slate-800 mx-1 hidden sm:block" />

                    <span className="text-xs text-slate-500 mr-1">Category:</span>
                    {['all', 'security', 'performance', 'quality', 'style', 'best-practice'].map((cat) => {
                      const isActive = categoryFilter === cat
                      const config = cat !== 'all' ? getCategoryConfig(cat) : null
                      return (
                        <button
                          key={cat}
                          onClick={() => setCategoryFilter(cat)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-all border ${isActive ? (config ? `${config.bg} ${config.color} border-current` : 'bg-slate-700 text-white border-slate-600') : 'bg-slate-900/40 text-slate-500 border-slate-800 hover:border-slate-700 hover:text-slate-400'}`}
                          type="button"
                        >
                          {cat === 'all' ? 'All' : getCategoryConfig(cat).text}
                        </button>
                      )
                    })}
                  </div>

                  {/* Findings List */}
                  <div className="space-y-2">
                    {filteredFindings.length === 0 ? (
                      <Card className="bg-slate-900/60 border-slate-800/60">
                        <CardContent className="py-8 text-center">
                          <FiCheck className="w-8 h-8 text-emerald-400 mx-auto mb-2" />
                          <p className="text-sm text-slate-400">
                            {findings.length === 0
                              ? 'No issues found. Your code looks great!'
                              : 'No findings match the selected filters.'}
                          </p>
                        </CardContent>
                      </Card>
                    ) : (
                      filteredFindings.map((finding) => (
                        <FindingCard key={finding?.id ?? Math.random()} finding={finding} />
                      ))
                    )}
                  </div>

                  <p className="text-[11px] text-slate-600 text-center">
                    Showing {filteredFindings.length} of {findings.length} findings
                  </p>
                </div>

                {/* Sidebar */}
                <div className="space-y-4">
                  {/* Score */}
                  <Card className="bg-slate-900/60 border-slate-800/60">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Quality Score</CardTitle>
                    </CardHeader>
                    <CardContent className="flex justify-center">
                      <QualityScoreCircle score={displayResult.summary?.overall_quality_score ?? 0} />
                    </CardContent>
                  </Card>

                  {/* Severity Distribution */}
                  <Card className="bg-slate-900/60 border-slate-800/60">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-xs font-semibold text-slate-400 uppercase tracking-wider">By Severity</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <DistributionBar items={severityDistribution} />
                    </CardContent>
                  </Card>

                  {/* Category Distribution */}
                  {categoryDistribution.length > 0 && (
                    <Card className="bg-slate-900/60 border-slate-800/60">
                      <CardHeader className="pb-2">
                        <CardTitle className="text-xs font-semibold text-slate-400 uppercase tracking-wider">By Category</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <DistributionBar items={categoryDistribution} />
                      </CardContent>
                    </Card>
                  )}

                  {/* Quick Stats */}
                  <Card className="bg-slate-900/60 border-slate-800/60">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Quick Stats</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-slate-500">Files Affected</span>
                        <span className="text-xs font-medium text-slate-300">
                          {new Set(findings.map((f) => f?.file).filter(Boolean)).size}
                        </span>
                      </div>
                      <Separator className="bg-slate-800" />
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-slate-500">Security Issues</span>
                        <span className="text-xs font-medium text-red-400">
                          {findings.filter((f) => f?.category?.toLowerCase() === 'security').length}
                        </span>
                      </div>
                      <Separator className="bg-slate-800" />
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-slate-500">Actionable Fixes</span>
                        <span className="text-xs font-medium text-emerald-400">
                          {findings.filter((f) => f?.suggestion).length}
                        </span>
                      </div>
                      <Separator className="bg-slate-800" />
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-slate-500">Code Snippets</span>
                        <span className="text-xs font-medium text-slate-300">
                          {findings.filter((f) => f?.code_snippet).length}
                        </span>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              </div>
            </div>
          )}

          {/* ---- Empty State (no results, not loading, sample data off) ---- */}
          {!displayResult && !loading && (
            <Card className="bg-slate-900/60 border-slate-800/60">
              <CardContent className="py-12 text-center">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-500/20 to-cyan-500/20 border border-emerald-500/20 flex items-center justify-center mx-auto mb-4">
                  <FiCode className="w-7 h-7 text-emerald-400" />
                </div>
                <h3 className="text-lg font-semibold text-slate-200 mb-2">Ready to Review Your Code</h3>
                <p className="text-sm text-slate-500 max-w-md mx-auto mb-4">
                  Paste your code, pull request diff, or any snippet above and hit
                  <span className="text-emerald-400 font-medium"> Analyze Code </span>
                  to get a comprehensive AI-powered review covering security, performance, quality, and style.
                </p>
                <div className="flex items-center justify-center gap-4 text-xs text-slate-600">
                  <span className="flex items-center gap-1"><FiShield className="w-3 h-3" /> Security</span>
                  <span className="flex items-center gap-1"><FiZap className="w-3 h-3" /> Performance</span>
                  <span className="flex items-center gap-1"><FiCode className="w-3 h-3" /> Quality</span>
                  <span className="flex items-center gap-1"><FiFileText className="w-3 h-3" /> Style</span>
                </div>
              </CardContent>
            </Card>
          )}

          {/* ---- Review History ---- */}
          {history.length > 0 && (
            <Card className="bg-slate-900/60 border-slate-800/60">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-semibold text-slate-300 flex items-center gap-2">
                  <FiClock className="w-4 h-4 text-slate-500" />
                  Recent Reviews
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="divide-y divide-slate-800/60">
                  {history.map((item) => (
                    <button
                      key={item.id}
                      onClick={() => handleLoadHistory(item)}
                      className="w-full flex items-center justify-between py-2.5 px-2 hover:bg-slate-800/40 rounded-lg transition-colors text-left group"
                      type="button"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Badge className="bg-slate-800 text-slate-400 text-[10px] border-slate-700 flex-shrink-0">{item.language}</Badge>
                        <span className="text-xs text-slate-500 truncate">
                          {item.codeSnippet ?? 'Review'}...
                        </span>
                      </div>
                      <div className="flex items-center gap-3 flex-shrink-0">
                        <span className="text-[11px] text-slate-600">
                          {item.totalIssues} issue{item.totalIssues !== 1 ? 's' : ''}
                        </span>
                        <span className={`text-xs font-semibold ${getScoreColor(item.qualityScore)}`}>
                          {item.qualityScore}/100
                        </span>
                        <FiChevronDown className="w-3 h-3 text-slate-600 group-hover:text-slate-400 transition-colors -rotate-90" />
                      </div>
                    </button>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* ---- Agent Status ---- */}
          <Card className="bg-slate-900/40 border-slate-800/40">
            <CardContent className="py-3 px-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className={`w-2 h-2 rounded-full ${activeAgentId ? 'bg-emerald-400 animate-pulse' : 'bg-slate-600'}`} />
                  <span className="text-[11px] text-slate-500">
                    Code Review Assistant Agent
                  </span>
                  <span className="text-[10px] text-slate-700 font-mono">{AGENT_ID}</span>
                </div>
                <span className="text-[11px] text-slate-600">
                  {activeAgentId ? 'Processing...' : 'Ready'}
                </span>
              </div>
            </CardContent>
          </Card>
        </main>
      </div>
    </ErrorBoundary>
  )
}
