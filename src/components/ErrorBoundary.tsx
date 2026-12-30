import { Component, type ErrorInfo, type ReactNode } from "react";

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || "Something went wrong.",
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("App ErrorBoundary caught:", error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen w-full items-center justify-center bg-[#0C0C12] px-4 text-center text-[#F7F7FB]">
          <div className="max-w-md rounded-[24px] border border-[#FF5C39]/40 bg-[#15161F] p-6">
            <h1 className="font-display text-2xl text-[#FF5C39]">
              SOMETHING GLITCHED
            </h1>
            <p className="mt-2 text-sm text-[#C6C8D6]">
              An unexpected error interrupted the arena. Refresh the page to
              jump back in.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 cursor-pointer rounded-full bg-[#C6F81A] px-6 py-2.5 text-sm font-extrabold text-[#0C0C12] hover:bg-[#D5FF3E]"
            >
              Reload App
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
