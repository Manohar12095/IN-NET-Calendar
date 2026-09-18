import Link from "next/link"
import { SplineScene } from "@/components/ui/SplineScene"
import { buttonVariants } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"

export default function VerifyEmailPage() {
  return (
    <div className="relative min-h-screen flex items-center justify-center p-4">
      <SplineScene url="https://prod.spline.design/vW6HMk6aCDcbffeC/scene.splinecode" />
      
      <div className="z-10 w-full max-w-md">
        <Card className="backdrop-blur-xl bg-background/80 border-white/20 shadow-2xl text-center">
          <CardHeader>
            <CardTitle className="text-3xl font-bold tracking-tighter">Check your email</CardTitle>
            <CardDescription>We&apos;ve sent you a verification link.</CardDescription>
          </CardHeader>
          
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Please check your inbox and click the link to verify your email address. 
              If you don&apos;t see it, check your spam folder.
            </p>
            
            <Link href="/login" className={buttonVariants({ variant: "default" }) + " w-full"}>
              Return to Login
            </Link>
          </CardContent>
          <CardFooter className="flex justify-center border-t border-border/50 pt-4">
            <p className="text-xs text-muted-foreground">
              innetcreations@gmail.com
            </p>
          </CardFooter>
        </Card>
      </div>
    </div>
  )
}
