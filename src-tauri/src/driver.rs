// driver.rs: WHO CAN BE RACED AGAINST. The one place that decides whether a car has a driver we stand behind. launch.rs asks it before a race goes out, home.rs hands its answer to the page
// with every car (`driver`), so the two never say different things.
//
// TO SWITCH A DRIVER OF OURS ON: write its car's folder name into OURS. The grid, the presets, the strengths and the skins are there and work with it as they are.
use std::path::Path;

/// The cars of the T-180 family (home.rs read_car) with a driver of ours, by folder name. None yet.
const OURS: &[&str] = &[];

/// What the page and the launch both say of the others.
pub const NONE: &str = "There are no T-180 opponents to race.";

fn among(ours: &[&str], car: &str) -> bool { ours.iter().any(|o| o.eq_ignore_ascii_case(car)) }

/// A car of the family: is its driver ours.
pub fn ours(car: &str) -> bool { among(OURS, car) }

/// Any installed car, by its folder: one outside the family is driven by the game's own driver, and always can be raced against.
pub fn stands(ac: &Path, car: &str) -> bool {
    crate::home::read_car(&ac.join("content").join("cars").join(car), car, crate::home::PINNED_CARS).map_or(true, |c| c.driver)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_car_written_into_the_list_has_a_driver_in_any_letters_and_no_other_has() {
        assert!(among(&["our_t180"], "Our_T180")); assert!(!among(&["our_t180"], "our_t180_b")); assert!(!among(&[], "t180_x"));
    }
}
