/// @desc Converts the JSON value of an option into the argument of its action.
/// @arg name
/// @arg option
/// @arg value

function api_option_parse(name, option, val)
{
	switch (option[1])
	{
		case "bool":
		{
			if (!is_bool(val) && !is_real(val))
				return api_error(name + " must be true or false")

			return (val ? true : false)
		}

		case "number":
		{
			if (!is_real(val) || val < option[2] || val > option[3])
				return api_error(name + " must be a number from " + string_decimals(option[2]) + " to " + string_decimals(option[3]))

			return val * option[4]
		}

		case "text":
		{
			if (!is_string(val) || val = "")
				return api_error(name + " must be a text")

			return val
		}

		case "bool3":
		{
			var flags = [ false, false, false ];
			for (var a = X; a <= Z; a++)
			{
				var flag = val;
				if (!is_bool(val) && ds_list_valid(val) && ds_list_size(val) = 3)
					flag = val[|a]

				if (!is_bool(flag))
					return api_error(name + " must be true, false or a list of three of them")

				flags[a] = (flag ? true : false)
			}

			return flags
		}

		case "particle_template":
		{
			if (!is_string(val) || is_undefined(particle_template_map[?val]))
				return api_error(name + " has an unknown sprite. See list_assets with the kind particle")

			return val
		}

		case "particle_source":
		{
			if (val = "sheet")
				return particle_sheet

			if (val = "template")
				return particle_template

			var src = api_find_timeline(val);
			if (src = null)
				return null

			if (src.part_of != null || src.type >= e_temp_type.amount || src.type = e_tl_type.PARTICLE_SPAWNER || src.type = e_tl_type.SCENERY)
				return api_error("This type of object can't be used as a particle")

			return src
		}

		case "particle_texture":
		case "particle_pack":
		{
			if (val = "default")
				return project_pack_res

			var sheet = (is_string(val) ? save_id_find(val) : null);
			if (sheet = null || sheet.object_index != obj_resource || (sheet.type != e_res_type.PACK && (option[1] = "particle_pack" || sheet.type != e_res_type.PARTICLE_SHEET)))
				return api_error(name + " must be default or the id of a pack" + (option[1] = "particle_pack" ? "" : " or particle sheet"))

			return sheet
		}

		case "vec3":
		{
			var vec = api_get_vec3(val, null);
			if (vec = null)
				return api_error(name + " must be a list of three numbers")

			for (var a = X; a <= Z; a++)
				if (vec[a] < option[2] || vec[a] > option[3])
					return api_error(name + " must have numbers from " + string_decimals(option[2]) + " to " + string_decimals(option[3]))

			return vec
		}

		case "color":
		{
			if (!is_string(val) || string_length(string_replace(val, "#", "")) != 6)
				return api_error(name + " must be a color such as #FF8800")

			return hex_to_color(val)
		}

		case "name":
		case "index":
		case "value":
		case "clouds":
		{
			var choices, text;
			choices = option[2]
			text = ""

			for (var i = 0; i < array_length(choices); i++)
			{
				if (choices[i] = val)
				{
					if (option[1] = "index")
						return i

					return val
				}

				text += (i > 0 ? ", " : "") + string(choices[i])
			}

			return api_error(name + " must be one of: " + text)
		}

		case "item":
		case "ground":
		{
			var slot = -1;
			if (is_string(val))
			{
				if (option[1] = "ground")
				{
					slot = minecraft_assets_block_texture_picker_slot_find(val)
					if (slot < 0)
						slot = minecraft_assets_block_texture_picker_slot_find("block/" + val)
				}
				else
				{
					if (!string_contains(val, "/"))
						val = "item/" + val
					slot = minecraft_assets_texture_picker_slot_find(val, mc_assets.item_texture_list)
				}
			}

			if (slot < 0)
				return api_error("No texture has the name given for " + name)

			return slot
		}

		case "model":
		{
			var model = (is_string(val) ? save_id_find(val) : null);
			if (model = null || model.object_index != obj_resource || model.type != e_res_type.MODEL)
				return api_error(name + " must be the id of an imported model")

			return model
		}

		case "resource":
		case "path":
		{
			if (!is_string(val))
				return api_error(name + " must be an id, default or none")

			if (val = "none")
				return null

			if (val = "default")
				return project_pack_res

			var obj = save_id_find(val);
			if (obj = null)
				return api_error("No resource or object has the id given for " + name)

			if (obj.object_index = obj_resource)
			{
				if (option[1] = "path")
					return api_error(name + " must be the id of a path")
			}
			else if (obj.object_index != obj_timeline || obj.type != (option[1] = "path" ? e_tl_type.PATH : e_tl_type.CAMERA))
				return api_error("The object given for " + name + " has the wrong type")

			return obj
		}
	}

	return api_error("Unknown option " + name)
}
