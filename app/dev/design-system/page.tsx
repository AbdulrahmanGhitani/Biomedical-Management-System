"use client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { LocalizedContent } from "@/components/localized-content";
import { useAppLanguage } from "@/lib/api/hooks";

const tokens = [
  "--bg",
  "--surface",
  "--surface-muted",
  "--border",
  "--text",
  "--text-muted",
  "--primary",
  "--success",
  "--warning",
  "--danger",
  "--info",
];
export default function DesignSystemPage() {
  const { language } = useAppLanguage();
  return (
    <LocalizedContent language={language}>
      <main className="min-h-screen bg-background p-6 text-foreground">
        <div className="mx-auto max-w-6xl space-y-8">
          <header>
            <p className="text-sm text-muted-foreground">Development only</p>
            <h1>Design system</h1>
            <p className="mt-2 text-muted-foreground">
              bms.suez visual language, tokens, controls, and status states.
            </p>
          </header>
          <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {tokens.map((token) => (
              <div key={token} className="rounded-md border bg-card p-3">
                <div
                  className="mb-2 h-8 rounded-md border"
                  style={{ background: `var(${token})` }}
                />
                <code className="text-xs">{token}</code>
              </div>
            ))}
          </section>
          <Card>
            <CardHeader>
              <CardTitle>Buttons and statuses</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap items-center gap-3">
              <Button>Primary action</Button>
              <Button variant="outline">Secondary action</Button>
              <Button variant="ghost">Quiet action</Button>
              <Button variant="destructive">Destructive</Button>
              <Badge>Working</Badge>
              <Badge variant="secondary">Due soon</Badge>
              <Badge variant="destructive">Overdue</Badge>
              <Badge variant="outline">Not scheduled</Badge>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Form controls</CardTitle>
            </CardHeader>
            <CardContent className="grid max-w-xl gap-3">
              <Input placeholder="Search assets or records" />
              <div className="flex gap-3">
                <Button disabled>Disabled</Button>
                <Button size="sm">Compact</Button>
                <Button size="lg">Large</Button>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Dense table</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-muted text-left">
                    <tr>
                      <th className="p-3">Record</th>
                      <th className="p-3">Status</th>
                      <th className="p-3">Updated</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-b">
                      <td className="p-3 font-medium">AMB-04</td>
                      <td className="p-3">
                        <Badge>Ready</Badge>
                      </td>
                      <td className="p-3 text-muted-foreground">Today, 08:20</td>
                    </tr>
                    <tr>
                      <td className="p-3 font-medium">WO-2026-0001</td>
                      <td className="p-3">
                        <Badge variant="destructive">Overdue</Badge>
                      </td>
                      <td className="p-3 text-muted-foreground">Yesterday</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </LocalizedContent>
  );
}
