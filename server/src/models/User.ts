import { model, Schema, type Types } from 'mongoose'

export const COLOR_REGEX = /^#[0-9a-fA-F]{6}$/
export const USERNAME_REGEX = /^[a-z0-9_]{3,20}$/

export interface IChatBg {
  kind: 'solid' | 'image'
  color: string
  url?: string | null
}

export interface ISettings {
  appTheme: 'light' | 'dark' | 'system'
  chatBg: IChatBg
  bubbleColor: string
}

export interface IUser {
  _id: Types.ObjectId
  username: string
  usernameLower: string
  passwordHash: string
  displayName: string
  avatarUrl?: string | null
  settings: ISettings
  createdAt: Date
  updatedAt: Date
}

export const DEFAULT_SETTINGS: ISettings = {
  appTheme: 'system',
  chatBg: { kind: 'solid', color: '#efeae2', url: null },
  bubbleColor: '#059669',
}

const chatBgSchema = new Schema<IChatBg>(
  {
    kind: { type: String, enum: ['solid', 'image'], default: 'solid' },
    color: { type: String, default: '#efeae2', match: COLOR_REGEX },
    url: { type: String, default: null },
  },
  { _id: false },
)

const settingsSchema = new Schema<ISettings>(
  {
    appTheme: { type: String, enum: ['light', 'dark', 'system'], default: 'system' },
    chatBg: { type: chatBgSchema, default: () => ({ ...DEFAULT_SETTINGS.chatBg }) },
    bubbleColor: { type: String, default: DEFAULT_SETTINGS.bubbleColor, match: COLOR_REGEX },
  },
  { _id: false },
)

const userSchema = new Schema<IUser>(
  {
    username: { type: String, required: true, trim: true },
    usernameLower: { type: String, required: true, unique: true, index: true },
    passwordHash: { type: String, required: true, select: false },
    displayName: { type: String, required: true, trim: true },
    avatarUrl: { type: String, default: null },
    settings: {
      type: settingsSchema,
      default: () => ({
        appTheme: DEFAULT_SETTINGS.appTheme,
        chatBg: { ...DEFAULT_SETTINGS.chatBg },
        bubbleColor: DEFAULT_SETTINGS.bubbleColor,
      }),
    },
  },
  { timestamps: true },
)

export const User = model<IUser>('User', userSchema)
