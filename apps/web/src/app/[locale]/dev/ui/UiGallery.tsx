'use client';

// Dev-only gallery (P51). Sample labels here are developer fixtures, not product copy.
import { FlaskConical, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
} from '@/components/ui/command';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { FieldMessage, Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { notify } from '@/lib/toast';

const VARIANTS = ['primary', 'accent', 'secondary', 'ghost', 'danger', 'link'] as const;
const SIZES = ['sm', 'md', 'lg'] as const;

export function UiGallery({ theme }: { theme: 'light' | 'dark' }) {
  const [paletteOpen, setPaletteOpen] = useState(false);
  const id = (s: string) => `${theme}-${s}`;
  return (
    <div className="flex flex-col gap-[24px]">
      <p className="k">{theme}</p>

      <section className="flex flex-col gap-[12px]">
        <p className="k">Button</p>
        {VARIANTS.map((v) => (
          <div key={v} className="flex flex-wrap items-center gap-[8px]">
            {SIZES.map((s) => (
              <Button key={s} variant={v} size={s}>
                {v} {s}
              </Button>
            ))}
            <Button variant={v} size="icon" aria-label="add">
              <Plus />
            </Button>
          </div>
        ))}
        <div className="flex flex-wrap items-center gap-[8px]">
          <Button loading>Saving</Button>
          <Button variant="secondary" icon={<FlaskConical />}>
            With icon
          </Button>
          <Button variant="accent" arrow>
            Try the sandbox
          </Button>
          <Button variant="danger" icon={<Trash2 />}>
            Reject
          </Button>
          <Button disabled>Disabled</Button>
        </div>
      </section>

      <section className="grid gap-[16px] sm:grid-cols-2">
        <p className="k sm:col-span-2">Inputs</p>
        <div>
          <Label htmlFor={id('a')}>Lot code</Label>
          <Input id={id('a')} placeholder="LOT-2026-000123" />
        </div>
        <div>
          <Label htmlFor={id('b')} required>
            Quantity
          </Label>
          <Input id={id('b')} aria-required defaultValue="120.5" />
        </div>
        <div>
          <Label htmlFor={id('c')}>With error</Label>
          <Input id={id('c')} aria-invalid defaultValue="1.2345" aria-describedby={id('c-err')} />
          <FieldMessage error id={id('c-err')}>
            Up to 3 decimals in kg.
          </FieldMessage>
        </div>
        <div>
          <Label htmlFor={id('d')}>Disabled</Label>
          <Input id={id('d')} disabled defaultValue="read only" />
        </div>
        <div className="sm:col-span-2">
          <Label htmlFor={id('e')}>Notes</Label>
          <Textarea id={id('e')} placeholder="Condition on arrival…" />
        </div>
        <div>
          <Label>Form</Label>
          <Select defaultValue="POWDER">
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="FRESH">Fresh</SelectItem>
              <SelectItem value="POWDER">Powder</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-[10px]">
          <label className="flex items-center gap-[8px] text-text-sm">
            <Checkbox defaultChecked /> Checkbox
          </label>
          <label className="flex items-center gap-[8px] text-text-sm">
            <Switch defaultChecked /> Switch
          </label>
          <RadioGroup defaultValue="a" className="flex gap-[16px]">
            <label className="flex items-center gap-[6px] text-text-sm">
              <RadioGroupItem value="a" /> Wild
            </label>
            <label className="flex items-center gap-[6px] text-text-sm">
              <RadioGroupItem value="b" /> Cultivated
            </label>
          </RadioGroup>
        </div>
      </section>

      <section className="flex flex-col gap-[12px]">
        <p className="k">Tabs</p>
        <Tabs defaultValue="overview">
          <TabsList>
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="lab" count={2}>
              Lab
            </TabsTrigger>
            <TabsTrigger value="history" count={14}>
              History
            </TabsTrigger>
          </TabsList>
          <TabsContent value="overview">Overview panel</TabsContent>
          <TabsContent value="lab">Lab panel</TabsContent>
          <TabsContent value="history">History panel</TabsContent>
        </Tabs>
      </section>

      <section className="flex flex-wrap gap-[8px]">
        <p className="k w-full">Toasts, dialog, sheet, menus</p>
        <Button variant="secondary" onClick={() => notify.success('Lot LOT-2026-000123 submitted')}>
          Toast ok
        </Button>
        <Button variant="secondary" onClick={() => notify.warning('Remaining 2.500 kg')}>
          Toast warn
        </Button>
        <Button
          variant="secondary"
          onClick={() =>
            notify.error(
              'Quantity exceeds what the lot holds',
              'E_QTY_EXCEEDS_AVAILABLE',
              'Copy error code',
            )
          }
        >
          Toast error
        </Button>
        <Dialog>
          <DialogTrigger asChild>
            <Button variant="secondary">Dialog</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Raise an investigation?</DialogTitle>
              <DialogDescription>
                Related lots held by other organisations will be flagged.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter showCloseButton>
              <Button variant="danger">Raise</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        <Sheet>
          <SheetTrigger asChild>
            <Button variant="secondary">Sheet</Button>
          </SheetTrigger>
          <SheetContent>
            <SheetHeader>
              <SheetTitle>PWD-01B</SheetTitle>
              <SheetDescription>Node details</SheetDescription>
            </SheetHeader>
          </SheetContent>
        </Sheet>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost">Menu</Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem>Profile</DropdownMenuItem>
            <DropdownMenuItem>Sign out</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="ghost">Popover</Button>
          </PopoverTrigger>
          <PopoverContent>Popover content</PopoverContent>
        </Popover>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="ghost">Tooltip</Button>
          </TooltipTrigger>
          <TooltipContent>Tooltip text</TooltipContent>
        </Tooltip>
        <Button
          variant="secondary"
          onClick={() => {
            setPaletteOpen(true);
          }}
        >
          Command palette
        </Button>
        <CommandDialog
          open={paletteOpen}
          onOpenChange={setPaletteOpen}
          title="Command palette"
          description="Search"
        >
          <PaletteBody />
        </CommandDialog>
      </section>

      <section className="flex flex-col gap-[12px]">
        <p className="k">Command (inline)</p>
        <div className="overflow-hidden rounded-lg border border-border">
          <Command>
            <PaletteBody />
          </Command>
        </div>
      </section>

      <section className="flex flex-col gap-[8px]">
        <p className="k">Skeleton · separator</p>
        <Skeleton className="h-[16px] w-[220px]" />
        <Skeleton className="h-[40px] w-full" />
        <Separator />
      </section>
    </div>
  );
}

function PaletteBody() {
  return (
    <>
      <CommandInput placeholder="Search lots, orders…" />
      <CommandList>
        <CommandEmpty>No results.</CommandEmpty>
        <CommandGroup heading="Lots">
          <CommandItem>
            <FlaskConical /> PWD-01B <CommandShortcut>↵</CommandShortcut>
          </CommandItem>
          <CommandItem>
            <FlaskConical /> AGG-01
          </CommandItem>
        </CommandGroup>
        <CommandGroup heading="Navigate">
          <CommandItem>
            My Work <CommandShortcut>G W</CommandShortcut>
          </CommandItem>
          <CommandItem>
            Lots <CommandShortcut>G L</CommandShortcut>
          </CommandItem>
        </CommandGroup>
      </CommandList>
    </>
  );
}
