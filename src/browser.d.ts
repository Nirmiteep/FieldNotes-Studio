interface BrowserPermissionsPolicy {
  allowsFeature(feature: string): boolean;
}
interface Document {
  readonly permissionsPolicy?: BrowserPermissionsPolicy;
  readonly featurePolicy?: BrowserPermissionsPolicy;
}
interface Navigator {
  readonly standalone?: boolean;
}
interface MediaTrackCapabilities {
  zoom?: MediaSettingsRange;
  exposureCompensation?: MediaSettingsRange;
}
interface MediaTrackSettings {
  zoom?: number;
  exposureCompensation?: number;
}
interface MediaTrackConstraintSet {
  zoom?: ConstrainDouble;
  exposureCompensation?: ConstrainDouble;
}
interface InstallPromptEvent extends Event {
  prompt(): Promise<unknown>;
}
interface WindowEventMap {
  beforeinstallprompt: InstallPromptEvent;
}
interface ExifMetadata {
  Make?: string;
  Model?: string;
  LensModel?: string;
  FocalLength?: number;
  FocalLengthIn35mmFormat?: number;
  FNumber?: number;
  ExposureTime?: number;
  ISO?: number;
  ISOSpeedRatings?: number;
  PhotographicSensitivity?: number;
}
interface ExifReader {
  parse(file: File, options: {gps: boolean; xmp: boolean; iptc: boolean; icc: boolean}): Promise<ExifMetadata | undefined>;
}
declare var exifr: ExifReader | undefined;
declare var leaflet: typeof import('leaflet') | undefined;
