/// @desc Finds a timeline by ID or by a unique name.
/// @arg key

function api_find_timeline(key)
{
	if (!is_string(key) || key = "")
		return api_error("The id of an object is missing")

	with (obj_timeline)
		if (save_id = key && !delete_ready)
			return id

	// A path such as Steve/Eyes/Eyebrows, steps in between can be left out
	var cut = string_last_pos("/", key);
	with (obj_timeline)
		if (!delete_ready && name = key)
			cut = 0

	if (cut > 1 && cut < string_length(key))
	{
		var above, childname, child, children;
		childname = string_copy(key, cut + 1, string_length(key) - cut)
		child = null
		children = 0

		above = api_find_timeline(string_copy(key, 1, cut - 1))
		if (above = null)
			return null

		with (obj_timeline)
		{
			if (delete_ready || (name != childname && display_name != childname && model_part_name != childname))
				continue

			var up = parent;
			while (up != app && up != above)
				up = up.parent

			if (up = above)
			{
				child = id
				children++
			}
		}

		if (children = 1)
			return child

		return api_error((children = 0 ? "Nothing under that object is named \"" : "Several objects under it are named \"") + childname + "\"")
	}

	var found, amount;
	found = null
	amount = 0

	with (obj_timeline)
	{
		if (delete_ready || part_of != null || (name != key && display_name != key))
			continue

		found = id
		amount++
	}

	if (amount = 0)
		return api_error("No object has the id or name \"" + key + "\"")

	if (amount > 1)
		return api_error("Several objects are named \"" + key + "\", use the id instead")

	return found
}
