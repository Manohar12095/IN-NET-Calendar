"use client"

import Image from 'next/image'
import { useEffect, useRef, useState } from 'react'

interface SplineSceneProps {
  url: string
  className?: string
}

export function SplineScene({ url, className = '' }: SplineSceneProps) {
  const [shouldLoad, setShouldLoad] = useState(false)
  const [isReady, setIsReady] = useState(false)
  const [hasError, setHasError] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    // Feature detect prefers-reduced-motion and mobile viewport
    const mediaQueryMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const mediaQueryMobile = window.matchMedia('(max-width: 768px)')

    if (mediaQueryMotion.matches || mediaQueryMobile.matches) {
      return
    }

    // Check for WebGPU support — Spline viewer needs it
    if (!('gpu' in navigator)) {
      return
    }

    setShouldLoad(true)

    // Load the web component if it hasn't been loaded yet
    if (!customElements.get('spline-viewer')) {
      const script = document.createElement('script')
      script.type = 'module'
      script.src = 'https://cdn.spline.design/@splinetool/viewer@2.0.53/build/spline-viewer.js'
      document.head.appendChild(script)
    }
  }, [])

  // Use ResizeObserver to ensure container has dimensions before mounting viewer
  useEffect(() => {
    if (!shouldLoad || !containerRef.current) return

    const observer = new ResizeObserver((entries) => {
      for (let entry of entries) {
        if (entry.contentRect.width > 0 && entry.contentRect.height > 0) {
          setIsReady(true)
          observer.disconnect()
          break
        }
      }
    })

    observer.observe(containerRef.current)
    return () => observer.disconnect()
  }, [shouldLoad])

  // Listen for errors on the spline-viewer element and hide it
  useEffect(() => {
    if (!isReady || !containerRef.current) return

    const viewer = containerRef.current.querySelector('spline-viewer')
    if (!viewer) return

    const handleError = () => setHasError(true)
    viewer.addEventListener('error', handleError)

    // Suppress cascading WebGPU uncaptured errors
    const handleDeviceError = (e: Event) => {
      if (e instanceof GPUUncapturedErrorEvent) {
        e.preventDefault()
        setHasError(true)
      }
    }

    const gpu = (navigator as Navigator & { gpu?: GPU }).gpu
    if (gpu) {
      gpu.requestAdapter().then(adapter => {
        adapter?.requestDevice().then(device => {
          device.addEventListener('uncapturederror', handleDeviceError)
        })
      })
    }

    return () => {
      viewer.removeEventListener('error', handleError)
    }
  }, [isReady])

  if (hasError) return null

  return (
    <div
      ref={containerRef}
      className={`absolute inset-0 -z-10 overflow-hidden pointer-events-none opacity-50 transition-opacity duration-1000 ${className}`}
    >
      {isReady && (
        <>
          {/* @ts-expect-error - custom element */}
          <spline-viewer url={url}></spline-viewer>

          {/* Cover the "Built with Spline" badge */}
          <div
            className="absolute bottom-3 left-3 pointer-events-none z-10"
            aria-hidden="true"
          >
            <Image
              src="/logo.jpg"
              alt="IN NET Creations"
              width={64}
              height={64}
              className="rounded-md opacity-90 object-contain"
              priority={false}
            />
          </div>
        </>
      )}
    </div>
  )
}
