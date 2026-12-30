export type CommandCategory =
  | 'app'
  | 'window'
  | 'system'
  | 'productivity'
  | 'navigation'
  | 'file';

export interface NexusCommand {
  id: string;
  title: string;
  description?: string;
  category: CommandCategory;
  iconName?: string;
  shortcutId?: string;
  shortcutHint?: string;
  keywords?: string[];
  isAvailable?: () => boolean;
  disabledReason?: string;
  execute: () => void | Promise<void>;
}

export interface CommandExecuteResult {
  ok: boolean;
  error?: string;
}

class CommandRegistry {
  private commands = new Map<string, NexusCommand>();

  public register(command: NexusCommand): () => void {
    this.commands.set(command.id, command);
    return () => {
      this.commands.delete(command.id);
    };
  }

  public registerMany(commands: NexusCommand[]): () => void {
    const disposers = commands.map((cmd) => this.register(cmd));
    return () => {
      for (const dispose of disposers) {
        dispose();
      }
    };
  }

  public get(id: string): NexusCommand | undefined {
    return this.commands.get(id);
  }

  public list(): NexusCommand[] {
    return Array.from(this.commands.values());
  }

  public async executeWithResult(id: string): Promise<CommandExecuteResult> {
    const cmd = this.commands.get(id);
    if (!cmd) {
      return {
        ok: false,
        error: `Buyruq topilmadi: "${id}". Faqat ro‘yxatdan o‘tgan Nexus OS buyruqlari bajariladi.`,
      };
    }

    if (cmd.isAvailable && !cmd.isAvailable()) {
      return {
        ok: false,
        error: cmd.disabledReason ?? `"${cmd.title}" buyrug‘ini hozir bajarib bo‘lmaydi.`,
      };
    }

    try {
      await cmd.execute();
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Buyruqni bajarishda xatolik yuz berdi.',
      };
    }
  }

  public async execute(id: string): Promise<boolean> {
    const res = await this.executeWithResult(id);
    return res.ok;
  }
}

export const commandRegistry = new CommandRegistry();
