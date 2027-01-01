/// @desc Returns whether an option is saved in the template of an object.
/// @arg name

function api_option_is_template(name)
{
	return (string_copy(name, 1, 6) = "model_" || string_copy(name, 1, 5) = "item_" || string_copy(name, 1, 6) = "block_" ||
			string_copy(name, 1, 6) = "shape_" || string_copy(name, 1, 9) = "particle_")
}
