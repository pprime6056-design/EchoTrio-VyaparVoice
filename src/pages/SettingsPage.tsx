import { Settings } from 'lucide-react'
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  PageHeader,
} from '../components/ui'

export function SettingsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="Configure shop details, currency formatting, and voice recognition preferences."
        badge={<Badge variant="neutral">Configuration</Badge>}
      />

      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-surface-muted text-ink-primary">
              <Settings className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <CardTitle>Workspace &amp; Voice Preferences</CardTitle>
              <CardDescription>
                Route shell ready for shop profile, GST details, and language
                settings.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-ink-secondary">
            Settings sections will be added here as backend configuration
            endpoints are integrated.
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
