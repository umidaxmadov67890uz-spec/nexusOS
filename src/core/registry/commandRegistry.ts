export type CommandCategory = 'system' | 'window' | 'app' | 'file';

export interface NexusCommand {
  id: string;
  title: string;
  category: CommandCategory;
  shortcutHint?: string;
  keywords?: string[];
  execute: () => void | Promise<void>;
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

  public async execute(id: string): Promise<boolean> {
    const cmd = this.commands.get(id);
    if (!cmd) {
      return false;
    }
    await cmd.execute();
    return true;
  }
}

export const commandRegistry = new CommandRegistry();
