/** Response for a presigned upload request. Client PUTs the file to `uploadUrl`. */
export interface PresignedUpload {
  key: string;
  uploadUrl: string;
  expiresIn: number;
}

/** Response for a time-limited media playback URL. */
export interface PlaybackUrl {
  url: string;
  expiresIn: number;
}
