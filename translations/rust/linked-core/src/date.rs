use std::fmt;
use std::str::FromStr;
use std::time::{SystemTime, UNIX_EPOCH};

const DAY: i64 = 86_400_000;
/// The span every library can write: a hundred million days around 1970.
const LIMIT: i64 = 100_000_000 * DAY;

/// A moment in time, in milliseconds, for `xsd:dateTime` values.
///
/// ```
/// use linked_core::DateTime;
///
/// let born = DateTime::parse("1990-05-17T10:30:15.25+02:00")?;
/// assert_eq!(born, DateTime::new(1990, 5, 17, 8, 30, 15)? + std::time::Duration::from_millis(250));
/// # Ok::<(), linked_core::InvalidDate>(())
/// ```
///
/// With the features `chrono` and `time` the types of those crates convert into it.
#[derive(Clone, Copy, PartialEq, Eq, Hash, PartialOrd, Ord)]
pub struct DateTime(i64);

/// A calendar day, for `xsd:date` values. The wire writes it as its midnight in UTC.
#[derive(Clone, Copy, PartialEq, Eq, Hash, PartialOrd, Ord)]
pub struct Date(i64);

/// A date that does not exist, is written in another form, or lies outside the years the wire can
/// hold (about ±271 000).
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct InvalidDate(String);

impl fmt::Display for InvalidDate {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "not a date: {}", self.0)
    }
}

impl std::error::Error for InvalidDate {}

impl DateTime {
    /// A moment in UTC, to the second.
    pub fn new(
        year: i32,
        month: u32,
        day: u32,
        hour: u32,
        minute: u32,
        second: u32,
    ) -> Result<Self, InvalidDate> {
        let invalid =
            || InvalidDate(format!("{year}-{month:02}-{day:02}T{hour:02}:{minute:02}:{second:02}Z"));
        if hour > 23 || minute > 59 || second > 59 {
            return Err(invalid());
        }
        let days = days_from_civil(year, month, day).ok_or_else(invalid)?;
        let time = i64::from(hour) * 3_600_000 + i64::from(minute) * 60_000 + i64::from(second) * 1000;
        Self::from_unix_millis(days * DAY + time).map_err(|_| invalid())
    }

    /// A moment as milliseconds since 1970-01-01T00:00:00Z.
    pub fn from_unix_millis(millis: i64) -> Result<Self, InvalidDate> {
        if (-LIMIT..=LIMIT).contains(&millis) {
            Ok(DateTime(millis))
        } else {
            Err(InvalidDate(format!("{millis} ms since 1970")))
        }
    }

    /// Reads `2020-01-31T14:30:00Z`: optional seconds and fraction, an offset or `Z`, or a day
    /// alone, which is its midnight in UTC. A time without an offset is refused, as it names no
    /// moment.
    pub fn parse(text: &str) -> Result<Self, InvalidDate> {
        let invalid = || InvalidDate(format!("{text:?}"));
        let Some((day, rest)) = text.split_once('T') else {
            return Date::parse(text).map(DateTime::from);
        };
        let days = parse_day(day).ok_or_else(invalid)?;
        let (time, offset) = parse_time(rest).ok_or_else(invalid)?;
        Self::from_unix_millis(days * DAY + time - offset).map_err(|_| invalid())
    }

    /// Milliseconds since 1970-01-01T00:00:00Z.
    pub fn unix_millis(self) -> i64 {
        self.0
    }

    /// Whether it can stand for a day.
    pub(crate) fn is_midnight(self) -> bool {
        self.0 % DAY == 0
    }
}

impl Date {
    /// A day of the Gregorian calendar.
    pub fn new(year: i32, month: u32, day: u32) -> Result<Self, InvalidDate> {
        let invalid = || InvalidDate(format!("{year}-{month:02}-{day:02}"));
        let days = days_from_civil(year, month, day).ok_or_else(invalid)?;
        if days.abs() > LIMIT / DAY {
            return Err(invalid());
        }
        Ok(Date(days))
    }

    /// Reads `2020-01-31`.
    pub fn parse(text: &str) -> Result<Self, InvalidDate> {
        parse_day(text)
            .filter(|days| days.abs() <= LIMIT / DAY)
            .map(Date)
            .ok_or_else(|| InvalidDate(format!("{text:?}")))
    }
}

/// The day it is in UTC.
impl From<DateTime> for Date {
    fn from(time: DateTime) -> Self {
        Date(time.0.div_euclid(DAY))
    }
}

impl From<Date> for DateTime {
    fn from(date: Date) -> Self {
        DateTime(date.0 * DAY)
    }
}

impl FromStr for DateTime {
    type Err = InvalidDate;
    fn from_str(text: &str) -> Result<Self, InvalidDate> {
        DateTime::parse(text)
    }
}

impl FromStr for Date {
    type Err = InvalidDate;
    fn from_str(text: &str) -> Result<Self, InvalidDate> {
        Date::parse(text)
    }
}

impl TryFrom<SystemTime> for DateTime {
    type Error = InvalidDate;
    fn try_from(time: SystemTime) -> Result<Self, InvalidDate> {
        let millis = match time.duration_since(UNIX_EPOCH) {
            Ok(after) => i64::try_from(after.as_millis()),
            Err(before) => {
                i64::try_from(before.duration().as_nanos().div_ceil(1_000_000)).map(|millis| -millis)
            }
        };
        Self::from_unix_millis(millis.unwrap_or(i64::MAX))
    }
}

/// Stops at the last moment the wire can hold.
impl std::ops::Add<std::time::Duration> for DateTime {
    type Output = DateTime;
    fn add(self, duration: std::time::Duration) -> DateTime {
        let millis = i64::try_from(duration.as_millis()).unwrap_or(i64::MAX);
        DateTime(self.0.saturating_add(millis).min(LIMIT))
    }
}

impl fmt::Debug for DateTime {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "DateTime({self})")
    }
}

impl fmt::Debug for Date {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "Date({self})")
    }
}

impl fmt::Display for DateTime {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        let (year, month, day) = civil_from_days(self.0.div_euclid(DAY));
        let time = self.0.rem_euclid(DAY);
        write_year(f, year)?;
        write!(
            f,
            "-{month:02}-{day:02}T{:02}:{:02}:{:02}.{:03}Z",
            time / 3_600_000,
            time / 60_000 % 60,
            time / 1000 % 60,
            time % 1000
        )
    }
}

impl fmt::Display for Date {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        let (year, month, day) = civil_from_days(self.0);
        write_year(f, year)?;
        write!(f, "-{month:02}-{day:02}")
    }
}

fn write_year(f: &mut fmt::Formatter<'_>, year: i64) -> fmt::Result {
    if (0..=9999).contains(&year) {
        write!(f, "{year:04}")
    } else {
        write!(f, "{}{:06}", if year < 0 { '-' } else { '+' }, year.abs())
    }
}

fn is_leap(year: i64) -> bool {
    (year % 4 == 0 && year % 100 != 0) || year % 400 == 0
}

fn days_in_month(year: i64, month: u32) -> u32 {
    match month {
        2 if is_leap(year) => 29,
        2 => 28,
        4 | 6 | 9 | 11 => 30,
        _ => 31,
    }
}

/// Days since 1970-01-01, counting years from March so that a leap day comes last.
fn days_from_civil(year: i32, month: u32, day: u32) -> Option<i64> {
    let year = i64::from(year);
    if !(1..=12).contains(&month) || day < 1 || day > days_in_month(year, month) {
        return None;
    }
    let shifted = if month <= 2 { year - 1 } else { year };
    let era = shifted.div_euclid(400);
    let year_of_era = shifted.rem_euclid(400);
    let day_of_year = (153 * ((i64::from(month) + 9) % 12) + 2) / 5 + i64::from(day) - 1;
    let day_of_era = year_of_era * 365 + year_of_era / 4 - year_of_era / 100 + day_of_year;
    let days = era * 146_097 + day_of_era - 719_468;
    // One day more than fits, for a moment whose offset brings it back.
    (days.abs() <= LIMIT / DAY + 1).then_some(days)
}

fn civil_from_days(days: i64) -> (i64, i64, i64) {
    let days = days + 719_468;
    let era = days.div_euclid(146_097);
    let day_of_era = days.rem_euclid(146_097);
    let year_of_era = (day_of_era - day_of_era / 1460 + day_of_era / 36_524 - day_of_era / 146_096) / 365;
    let day_of_year = day_of_era - (365 * year_of_era + year_of_era / 4 - year_of_era / 100);
    let shifted = (5 * day_of_year + 2) / 153;
    let month = if shifted < 10 { shifted + 3 } else { shifted - 9 };
    let year = year_of_era + era * 400 + i64::from(month <= 2);
    (year, month, day_of_year - (153 * shifted + 2) / 5 + 1)
}

fn digits(text: &str, count: usize) -> Option<u32> {
    if text.len() == count && text.bytes().all(|b| b.is_ascii_digit()) {
        text.parse().ok()
    } else {
        None
    }
}

fn parse_day(text: &str) -> Option<i64> {
    if !text.is_ascii() {
        return None;
    }
    let (sign, unsigned, width) = match text.as_bytes().first()? {
        b'+' => (1, &text[1..], 6),
        b'-' => (-1, &text[1..], 6),
        _ => (1, text, 4),
    };
    let mut parts = unsigned.splitn(3, '-');
    let year = digits(parts.next()?, width)? as i32 * sign;
    let month = digits(parts.next()?, 2)?;
    let day = digits(parts.next()?, 2)?;
    if text.starts_with('-') && year == 0 {
        return None;
    }
    days_from_civil(year, month, day)
}

/// The milliseconds since midnight, and the offset from UTC.
fn parse_time(text: &str) -> Option<(i64, i64)> {
    if !text.is_ascii() {
        return None;
    }
    let (clock, offset) = if let Some(clock) = text.strip_suffix('Z') {
        (clock, 0)
    } else {
        let at = text.rfind(['+', '-'])?;
        let (hours, minutes) = text[at + 1..].split_once(':')?;
        let (hours, minutes) = (digits(hours, 2)?, digits(minutes, 2)?);
        if hours > 23 || minutes > 59 {
            return None;
        }
        let offset = i64::from(hours * 60 + minutes) * 60_000;
        (&text[..at], if text.as_bytes()[at] == b'-' { -offset } else { offset })
    };
    let (clock, fraction) = match clock.split_once('.') {
        Some((clock, fraction)) if clock.len() == 8 => (clock, Some(fraction)),
        Some(_) => return None,
        None => (clock, None),
    };
    let mut parts = clock.split(':');
    let hour = digits(parts.next()?, 2)?;
    let minute = digits(parts.next()?, 2)?;
    let second = parts.next().map_or(Some(0), |second| digits(second, 2))?;
    let millis = match fraction {
        Some(fraction) if !fraction.is_empty() && fraction.bytes().all(|b| b.is_ascii_digit()) => {
            format!("{fraction:0<3}")[..3].parse().ok()?
        }
        Some(_) => return None,
        None => 0,
    };
    let end_of_day = hour == 24 && minute == 0 && second == 0 && millis == 0;
    if parts.next().is_some() || (hour > 23 && !end_of_day) || minute > 59 || second > 59 {
        return None;
    }
    Some((i64::from(hour * 3600 + minute * 60 + second) * 1000 + millis, offset))
}

#[cfg(feature = "chrono")]
impl<Tz: chrono::TimeZone> TryFrom<chrono::DateTime<Tz>> for DateTime {
    type Error = InvalidDate;
    fn try_from(time: chrono::DateTime<Tz>) -> Result<Self, InvalidDate> {
        DateTime::from_unix_millis(time.timestamp_millis())
    }
}

#[cfg(feature = "chrono")]
impl TryFrom<chrono::NaiveDate> for Date {
    type Error = InvalidDate;
    fn try_from(day: chrono::NaiveDate) -> Result<Self, InvalidDate> {
        use chrono::Datelike;
        Date::new(day.year(), day.month(), day.day())
    }
}

#[cfg(feature = "time")]
impl TryFrom<time::OffsetDateTime> for DateTime {
    type Error = InvalidDate;
    fn try_from(time: time::OffsetDateTime) -> Result<Self, InvalidDate> {
        let millis = time.unix_timestamp_nanos().div_euclid(1_000_000);
        DateTime::from_unix_millis(i64::try_from(millis).unwrap_or(i64::MAX))
    }
}

#[cfg(feature = "time")]
impl TryFrom<time::Date> for Date {
    type Error = InvalidDate;
    fn try_from(day: time::Date) -> Result<Self, InvalidDate> {
        Date::new(day.year(), u32::from(u8::from(day.month())), u32::from(day.day()))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn dates_read_and_write() {
        for (text, wire) in [
            ("2020-01-01", "2020-01-01T00:00:00.000Z"),
            ("2020-02-29T23:59:59.007Z", "2020-02-29T23:59:59.007Z"),
            ("2020-01-01T00:30:00+02:00", "2019-12-31T22:30:00.000Z"),
            ("1969-12-31T23:59:59.9999-00:30", "1970-01-01T00:29:59.999Z"),
            ("0099-03-01T00:00Z", "0099-03-01T00:00:00.000Z"),
            ("-000001-03-01", "-000001-03-01T00:00:00.000Z"),
            ("+275760-09-13", "+275760-09-13T00:00:00.000Z"),
            ("2020-01-01T24:00:00Z", "2020-01-02T00:00:00.000Z"),
        ] {
            assert_eq!(DateTime::parse(text).unwrap().to_string(), wire, "{text}");
        }
        for bad in [
            "",
            "2020",
            "2021-02-29",
            "2020-13-01",
            "2020-1-1",
            "2020-01-01T10:00",
            "2020-01-01T25:00Z",
            "2020-01-01T10:00:00.Z",
            "2020-01-01T10:60Z",
            "+275760-09-14",
            "-000000-01-01",
            "2020-01-01T1é:00Z",
            "é",
            "2020-01-01T24:00:01Z",
        ] {
            assert!(DateTime::parse(bad).is_err(), "{bad}");
        }
    }

    #[test]
    fn every_day_survives_the_round_trip() {
        for days in (-100_000_000..=100_000_000).step_by(9_973) {
            let date = Date(days);
            assert_eq!(Date::parse(&date.to_string()), Ok(date));
        }
        assert_eq!(Date::new(1970, 1, 1), Ok(Date(0)));
        assert!(Date::new(1900, 2, 29).is_err());
        assert!(Date::new(i32::MAX, 1, 1).is_err());
    }

    #[test]
    fn system_time_converts() {
        let before = UNIX_EPOCH - std::time::Duration::from_micros(1500);
        assert_eq!(DateTime::try_from(before).unwrap().unix_millis(), -2);
        assert_eq!(DateTime::try_from(UNIX_EPOCH).unwrap().unix_millis(), 0);
    }
}
