"use client";

import * as React from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export interface CreateQueueValues {
  name: string;
  officeName: string;
  ticketPrefix: string;
  description: string | null;
  isActive: boolean;
}

interface CreateQueueCardProps {
  creating: boolean;
  onCreate: (values: CreateQueueValues) => Promise<boolean>;
}

/**
 * Form card enabling Administrators to create and optionally unlock a campus queue.
 */
export function CreateQueueCard({ creating, onCreate }: CreateQueueCardProps) {
  const [name, setName] = React.useState("");
  const [officeName, setOfficeName] = React.useState("");
  const [ticketPrefix, setTicketPrefix] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [isActive, setIsActive] = React.useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const ok = await onCreate({
      name: name.trim(),
      officeName: officeName.trim(),
      ticketPrefix: ticketPrefix.trim().toUpperCase(),
      description: description.trim() || null,
      isActive,
    });
    if (ok) {
      setName("");
      setOfficeName("");
      setTicketPrefix("");
      setDescription("");
      setIsActive(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <Plus className="h-5 w-5 text-primary" aria-hidden="true" />
          Create Campus Queue
        </CardTitle>
        <CardDescription>
          Configure a new administrative queue, office location, and ticket code prefix.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={(e) => void handleSubmit(e)} className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="create-queue-name">Queue Name</Label>
            <Input
              id="create-queue-name"
              required
              minLength={2}
              maxLength={120}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Bonafide Certificate Desk"
              disabled={creating}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="create-queue-office">Office Location / Name</Label>
            <Input
              id="create-queue-office"
              required
              minLength={2}
              maxLength={120}
              value={officeName}
              onChange={(e) => setOfficeName(e.target.value)}
              placeholder="e.g., Student Affairs Block A, Room 104"
              disabled={creating}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="create-queue-prefix">
              Ticket Prefix (2–8 uppercase letters/numbers)
            </Label>
            <Input
              id="create-queue-prefix"
              required
              minLength={2}
              maxLength={8}
              pattern="^[A-Za-z0-9]{2,8}$"
              value={ticketPrefix}
              onChange={(e) => setTicketPrefix(e.target.value.toUpperCase())}
              placeholder="e.g., BON"
              disabled={creating}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="create-queue-description">Description (Optional)</Label>
            <Input
              id="create-queue-description"
              maxLength={500}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What services or documents this counter handles"
              disabled={creating}
            />
          </div>

          <div className="flex items-center gap-2 sm:col-span-2">
            <input
              id="create-queue-active"
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              disabled={creating}
              className="h-4 w-4 rounded border-border text-primary focus:ring-2 focus:ring-primary"
            />
            <Label htmlFor="create-queue-active" className="font-normal">
              Activate queue immediately so approved students can join
            </Label>
          </div>

          <div className="sm:col-span-2">
            <Button type="submit" disabled={creating}>
              <Plus className="mr-1.5 h-4 w-4" aria-hidden="true" />
              {creating ? "Creating queue..." : "Create Queue"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
