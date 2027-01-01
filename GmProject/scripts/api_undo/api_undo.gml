/// @arg map
/// @arg redo

function api_undo(map, redo)
{
	var steps, done;
	steps = clamp(value_get_real(map[?"steps"], 1), 1, 1000)
	done = 0

	for (var i = 0; i < steps; i++)
	{
		if (redo)
		{
			if (history_pos = 0)
				break

			action_toolbar_redo()
		}
		else
		{
			if (history_pos = history_amount)
				break

			action_toolbar_undo()
		}

		done++
	}

	tl_update_list()

	api_reply_start()
	json_save_var("steps", done)
	json_save_var("undo_left", history_amount - history_pos)
	json_save_var("redo_left", history_pos)
}
