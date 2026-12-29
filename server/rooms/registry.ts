import { randomInt, randomUUID } from "node:crypto";
import {
  codeLength,
  codeLetters,
  rules,
  type Lobby,
  type Command,
  type GameSettings,
} from "../../shared/contracts.js";
import { LobbyError } from "./validation.js";

interface Member {
  id: string;
  name: string;
  session: string;
  playing: boolean;
  disconnectedAt?: number;
}
interface Room {
  code: string;
  settings: GameSettings;
  hostId: string;
  locked: boolean;
  members: Map<string, Member>;
  removed: Set<string>;
}
interface Delivery {
  expired:(code:string)=>boolean;
  close: (code: string) => void;
  update: (lobby: Lobby) => void;
  enter: (session: string, code: string, id: string) => void;
  exit: (session: string, code: string, reason: string) => void;
}
function snapshot(room: Room): Lobby {
  const { code, settings, hostId, locked } = room;
  return {
    code,
    settings,
    hostId,
    locked,
    members: Array.from(
      room.members.values(),
      ({ id, name, playing, disconnectedAt }) => ({
        id,
        name,
        playing,
        connected: disconnectedAt === undefined,
      }),
    ),
  };
}

export class Registry {
  private rooms = new Map<string, Room>();
  private memberships = new Map<string, Room>();
  constructor(private delivery: Delivery) {}
  private newCode() {
    let code: string;
    do {
      code = Array.from(
        { length: codeLength },
        () => codeLetters[randomInt(codeLetters.length)],
      ).join("");
    } while (this.rooms.has(code));
    return code;
  }
  private publish(room: Room) {
    this.delivery.update(snapshot(room));
  }
  private add(room: Room, session: string, name: string, playing: boolean) {
    const member = { id: randomUUID(), session, name, playing };
    if (!room.members.size) room.hostId = member.id;
    room.members.set(session, member);
    this.memberships.set(session, room);
    this.delivery.enter(session, room.code, member.id);
    this.publish(room);
  }
  private remove(room: Room, member: Member, reason: string) {
    room.members.delete(member.session);
    this.memberships.delete(member.session);
    this.delivery.exit(member.session, room.code, reason);
    if (!room.members.size) {
      this.rooms.delete(room.code);
      this.delivery.close(room.code);
      return;
    }
    if (member.id === room.hostId) {
      // Promote the longest-standing connected player, preserving their competitive slot.
      const remaining = [...room.members.values()];
      const next =
        remaining.find((m) => m.disconnectedAt === undefined) ?? remaining[0];
      room.hostId = next.id;
      room.settings = { ...room.settings, playingHost: next.playing };
    }
  }
  execute(session: string, command: Command) {
    const current = this.memberships.get(session);
    if (command.type === "create" || command.type === "join") {
      if (current) throw new LobbyError("Leave your current room first.");
      if (command.type === "create") {
        const room: Room = {
          code: this.newCode(),
          members: new Map(),
          removed: new Set(),
          settings: command.settings,
          hostId: "",
          locked: false,
        };
        this.rooms.set(room.code, room);
        this.add(room, session, command.name, command.settings.playingHost);
        return;
      }
      const room = this.rooms.get(command.code);
      if (!room) throw new LobbyError("Room not found. Check the code.");
      if (room.locked) throw new LobbyError("This game has already started.");
      if (room.removed.has(session))
        throw new LobbyError("The host removed you from this room.");
      const members = [...room.members.values()];
      if (members.filter((m) => m.playing).length >= room.settings.capacity)
        throw new LobbyError("This room is full.");
      if (
        members.some((m) => m.name.toUpperCase() === command.name.toUpperCase())
      )
        throw new LobbyError("That name is already taken.");
      this.add(room, session, command.name, true);
      return;
    }
    const actor = current?.members.get(session);
    if (!current || !actor || actor.disconnectedAt !== undefined)
      throw new LobbyError("You are not in this room.");
    if (command.type === "leave") this.remove(current, actor, "");
    else {
      if (current.hostId !== actor.id)
        throw new LobbyError("Only the host can do that.");
      if (current.locked) throw new LobbyError("The roster is locked.");
      const members = [...current.members.values()];
      if (command.type === "kick") {
        const target = members.find((m) => m.id === command.id);
        if (!target || target === actor)
          throw new LobbyError("Select another participant.");
        current.removed.add(target.session);
        this.remove(current, target, "The host removed you from this room.");
      } else {
        if (
          members.filter((m) => m.playing && m.disconnectedAt === undefined)
            .length < 2
        )
          throw new LobbyError("Connect at least two players to start.");
        // Only connected players enter the initial draw.
        for (const member of members)
          if (member.disconnectedAt !== undefined)
            this.remove(current, member, "");
        current.locked = true;
      }
    }
    if (current.members.size) this.publish(current);
  }
  resume(session: string) {
    const room = this.memberships.get(session);
    const member = room?.members.get(session);
    if (!room || !member) return;
    delete member.disconnectedAt;
    this.delivery.enter(session, room.code, member.id);
    this.publish(room);
  }
  disconnect(session: string, now: number) {
    const room = this.memberships.get(session);
    const member = room?.members.get(session);
    if (room && member) {
      member.disconnectedAt = now;
      this.publish(room);
    }
  }
  sweep(now: number) {
    for (const room of this.rooms.values()) {
      if(this.delivery.expired(room.code)){
        for(const member of room.members.values())this.remove(room,member,'This completed tournament has closed.')
        continue
      }
      const offline = [...room.members.values()].filter(
        (m) =>
          m.disconnectedAt !== undefined &&
          now - m.disconnectedAt >= rules.graceSeconds * 1000,
      );
      // Retain started rosters for reconnects while anyone is still present.
      if (
        !offline.length ||
        (room.locked && offline.length < room.members.size)
      )
        continue;
      for (const m of offline) this.remove(room, m, "");
      if (room.members.size) this.publish(room);
    }
  }
}
