/**
 * The average time public high schools start, by state, in 2020-21. National Center for Education Statistics, National Teacher
 * and Principal Survey: https://nces.ed.gov/surveys/ntps/estable/table/ntps/ntps2021_srt04_s1s (US government, public domain).
 * There is no free list with the times of every school, so people look up their own school or start from this.
 */
export const HIGH_START: Record<string, string> = {
  Alabama: '7:52', Alaska: '8:24', Arizona: '7:58', Arkansas: '8:03', California: '8:25', Colorado: '8:08', Connecticut: '7:30', Delaware: '7:52', 'District of Columbia': '9:06', Florida: '8:00',
  Georgia: '7:49', Hawaii: '8:12', Idaho: '8:12', Illinois: '8:10', Indiana: '8:09', Iowa: '8:14', Kansas: '7:57', Kentucky: '8:03', Louisiana: '7:45', Maine: '8:11',
  Maryland: '8:30', Massachusetts: '7:46', Michigan: '8:05', Minnesota: '8:06', Mississippi: '8:04', Missouri: '7:56', Montana: '8:16', Nebraska: '8:02', Nevada: '7:46', 'New Hampshire': '7:53',
  'New Jersey': '8:11', 'New Mexico': '8:18', 'New York': '8:06', 'North Carolina': '8:21', 'North Dakota': '8:23', Ohio: '7:50', Oklahoma: '8:12', Oregon: '8:45', Pennsylvania: '8:00', 'Rhode Island': '7:53',
  'South Carolina': '8:23', 'South Dakota': '8:10', Tennessee: '7:53', Texas: '8:09', Utah: '7:57', Vermont: '8:22', Virginia: '8:30', Washington: '8:16', 'West Virginia': '7:54', Wisconsin: '8:02', Wyoming: '7:58',
}
/** Public middle schools in the whole country, same survey. States are not listed for them. */
export const MIDDLE_START = '8:11'
