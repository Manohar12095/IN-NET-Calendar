import Link from "next/link";
import { ArrowLeft, Layers } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface PhasePreviewCardProps {
  title: string;
  phase: string;
  description: string;
}

export function PhasePreviewCard({
  title,
  phase,
  description,
}: PhasePreviewCardProps) {
  return (
    <Card className="max-w-xl">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-primary" />
            <CardTitle>{title}</CardTitle>
          </div>
          <Badge variant="outline">{phase}</Badge>
        </div>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        <Button asChild variant="outline" size="sm">
          <Link href="/dashboard">
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Dashboard
          </Link>
        </Button>
      </CardContent>
    </Card>
  );
}
