import { Component, type ErrorInfo, type ReactNode } from 'react'
import { AppErrorScreen } from './AppErrorScreen'

interface ErrorBoundaryProps {
  children: ReactNode
  /**
   * ما يُعرض بدل الأبناء بعد الخطأ. بدونه تُستبدل الصفحة كلها بشاشة خطأ التطبيق؛ ومعه يبقى الخطأ محصوراً
   * في ميزة واحدة (لوحة مثلاً) وتعمل بقية الواجهة. `reset` يجعل الحدّ يجرّب أبناءه من جديد.
   */
  fallback?: (reset: () => void) => ReactNode
  /** إن تغيّرت إحدى هذه القيم بعد خطأ، يجرّب الحدّ أبناءه من جديد (مثلاً: لوحة فُتحت مرة أخرى) */
  resetKeys?: readonly unknown[]
}

interface ErrorBoundaryState {
  hasError: boolean
}

function haveKeysChanged(previous: readonly unknown[] = [], next: readonly unknown[] = []): boolean {
  return previous.length !== next.length || previous.some((key, index) => !Object.is(key, next[index]))
}

/**
 * حدّ التقاط أخطاء React (Error Boundary)
 *
 * ملاحظة تقنية: يجب أن يكون Error Boundary مكوّن كلاس (Class Component)
 * حصراً — React لا يوفّر حتى الآن معادلاً له عبر Hooks (لا يوجد
 * useErrorBoundary). هذا هو الاستثناء الوحيد لمكوّن كلاس في كامل المشروع.
 *
 * الغرض: أي استثناء غير متوقع أثناء الرسم (مثال: بنية بيانات غير متوقعة
 * نتجت عن تعديل يدوي لقيمة في localStorage عبر أدوات المطوّر) كان سيُسقط
 * الصفحة بيضاء بالكامل دون أي تفسير للمستخدم. الآن يُعرض بدلاً من ذلك
 * واجهة استرداد واضحة (AppErrorScreen): إعادة التحميل، أو تنزيل نسخة من
 * البيانات، أو حذفها بعد تأكيد.
 *
 * الحدّ الجذري في App.tsx يحمي التطبيق كله؛ وحدود أصغر بـ `fallback` تحيط
 * بكل لوحة ثقيلة (القراءة، الإعدادات، المفردات، الاختصارات) في WatchScreen،
 * فعطل لوحة واحدة لا يُسقط المشغّل وبقية الشاشة.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true }
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    // تسجيل محلي في وحدة التحكم فقط — لا يوجد أي إرسال تلقائي لأي خادم
    // خارجي، اتساقاً مع كون هذا تطبيقاً من جهة العميل بالكامل دون تتبّع
    console.error('Unexpected error inside the app:', error, errorInfo.componentStack)
  }

  componentDidUpdate(previous: ErrorBoundaryProps): void {
    if (this.state.hasError && haveKeysChanged(previous.resetKeys, this.props.resetKeys)) {
      this.setState({ hasError: false })
    }
  }

  private reset = (): void => {
    this.setState({ hasError: false })
  }

  render(): ReactNode {
    if (!this.state.hasError) return this.props.children
    if (this.props.fallback) return this.props.fallback(this.reset)
    return <AppErrorScreen />
  }
}
